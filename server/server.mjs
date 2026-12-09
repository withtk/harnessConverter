#!/usr/bin/env node
// 코드 분석기 — 로컬 서버 (의존성 없음, Node 18+)
// 브라우저(web/ React 앱, 빌드 결과 web/dist) ↔ 이 서버 ↔ 하네스 CLI(claude, aider, opencode 등)
import http from 'node:http';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { IS_WIN, claudeCandidates, isWinSystemDir, killTree, resolveClaudeSetting, whichCommand, lineSplitter, outputCollector, nativePicker, normalizeUserPath, pickFolder, resolveCommand, shellCommand, spawnCommand, spawnResolved, winCmdLine } from './platform.mjs';
import { citedPaths, estimateTokens, fingerprint, profilePaths, readProfile, registerAsis, validateHandoff, validateNote, validateProfile, validateSummary } from './analyze.mjs';
import { extractMethod, hashText, readOperationId, setOperationId } from './bundle.mjs';
import { archiveMarkdown, buildArchive, descCandidates, hasItem, loadArchive, readDesc, readJsonOut, readTobeMap, saveArchive, updateDesc, updateTobeMap } from './archive.mjs';

// 이 파일은 server/ 아래에 있다. .runs/·.settings.json·web/dist·scripts/ 는 프로젝트 루트 기준
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4317;
const HOST = '127.0.0.1';
const TOKEN = crypto.randomBytes(16).toString('hex');
const RUNS = path.join(DIR, '.runs');
const SKIP_DIRS = new Set(['node_modules', '.git', '.svn', 'target', 'build', 'dist', 'out', 'bin', '.idea', '.gradle', '.vscode']);
const ALLOWED_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const ALLOWED_ORIGINS = new Set([...ALLOWED_HOSTS].map(h => `http://${h}`));
const MAX_LOG_LINES = 20000;

const jobs = new Map();      // jobId -> job
const listeners = new Map(); // jobId -> Set<res>

/* ---------- 콘솔 설정 (.settings.json, git 제외) ---------- */
// LLM 은 고르지 않는다. 하네스(Claude Code)가 자기 설정(~/.claude/settings.json 등)대로 연결한 LLM 을 그대로 쓴다.
const SETTINGS_FILE = path.join(DIR, '.settings.json');
const settings = { extraEnv: '', claudePath: '' };
try {
  const saved = JSON.parse(fss.readFileSync(SETTINGS_FILE, 'utf8'));
  settings.extraEnv = String(saved.extraEnv ?? saved.llm?.extraEnv ?? ''); // 예전 형식(llm.extraEnv)도 읽음
  settings.claudePath = String(saved.claudePath ?? '');
} catch {}
// claude 실행 파일: 설정에 경로가 있으면 그것, 없으면 PATH 의 claude (fnm 처럼 PATH 가 셸마다 다르면 직접 지정)
const claudeCmd = () => settings.claudePath || 'claude';
const isClaudeName = a => /^claude(\.(cmd|exe|bat))?$/i.test(a);
const saveSettings = () => fs.writeFile(SETTINGS_FILE, JSON.stringify(settings, null, 2), { mode: 0o600 });

function parseEnvLines(s) {
  const out = {};
  for (const line of String(s || '').split(/\r?\n/)) {
    const t = line.trim(); if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('='); if (i < 1) continue;
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}
// 출력은 화면 로그로만 보므로 터미널 색 코드를 끈다 (Windows 에서 ←[31m 같은 기호로 보임). 사용자가 직접 정했으면 그 값
const buildEnv = () => ({ NO_COLOR: '1', FORCE_COLOR: '0', ...process.env, ...parseEnvLines(settings.extraEnv) });


/* ---------- Claude Code 가 쓰는 LLM 알아내기 ---------- */
// Claude Code 는 실행 환경변수 위에 settings 파일의 env 를 덮어쓴다(사용자 < 프로젝트 < 로컬 < 관리형).
// 모델은 ANTHROPIC_MODEL 환경변수가 settings 의 model 보다 우선.
const MANAGED_SETTINGS = process.platform === 'darwin' ? '/Library/Application Support/ClaudeCode/managed-settings.json'
  : process.platform === 'win32' ? 'C:\\Program Files\\ClaudeCode\\managed-settings.json' : '/etc/claude-code/managed-settings.json';
const LLM_KEYS = [
  ['ANTHROPIC_BASE_URL', 'Base URL'],
  ['ANTHROPIC_MODEL', '메인 모델'],
  ['ANTHROPIC_DEFAULT_OPUS_MODEL', 'Opus 자리 모델'],
  ['ANTHROPIC_DEFAULT_SONNET_MODEL', 'Sonnet 자리 모델'],
  ['ANTHROPIC_DEFAULT_HAIKU_MODEL', '보조(Haiku 자리) 모델'],
  ['ANTHROPIC_SMALL_FAST_MODEL', '보조 모델(이전 이름)'],
  ['CLAUDE_CODE_SUBAGENT_MODEL', '서브에이전트 모델'],
  ['CLAUDE_CODE_USE_BEDROCK', 'Amazon Bedrock'],
  ['CLAUDE_CODE_USE_VERTEX', 'Google Vertex AI'],
  ['ANTHROPIC_AUTH_TOKEN', '인증 토큰', true],
  ['ANTHROPIC_API_KEY', 'API 키', true],
  ['API_TIMEOUT_MS', 'API 타임아웃(ms)'],
  ['CLAUDE_CODE_MAX_OUTPUT_TOKENS', '최대 출력 토큰'],
  ['CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC', '외부 통신 끄기'],
];
const tildify = p => p.startsWith(os.homedir()) ? '~' + p.slice(os.homedir().length) : p;

async function readJson(file) {
  try { return { json: JSON.parse(await fs.readFile(file, 'utf8')) }; }
  catch (e) { return e.code === 'ENOENT' ? null : { error: e.message }; }
}
function claudeVersion(env) {
  return new Promise(resolve => {
    const s = outputCollector();
    let p;
    try { p = spawnCommand([claudeCmd(), '--version'], { env }); } catch (e) { return resolve({ ok: false, text: e.message }); }
    const timer = setTimeout(() => killTree(p), 15000);
    p.stdout.on('data', s.push); p.stderr.on('data', s.push);
    p.on('error', e => { clearTimeout(timer); resolve({ ok: false, text: e.code === 'ENOENT' ? 'claude 명령을 찾을 수 없습니다 (설치: npm i -g @anthropic-ai/claude-code)' : e.message }); });
    p.on('close', code => { clearTimeout(timer); resolve({ ok: code === 0, text: s.text().trim().slice(0, 200) }); });
  });
}

// 설정에 모델이 없으면 Claude Code 가 계정 기본값을 고른다 — claude -p 의 첫 init 이벤트에서 실제 모델명을 읽고 바로 끈다
function probeClaudeModel(cwd, env) {
  return new Promise(resolve => {
    let p, done = false;
    const finish = v => { if (done) return; done = true; clearTimeout(timer); killTree(p); resolve(v); };
    try {
      p = spawnCommand([claudeCmd(), '-p', 'ok', '--output-format', 'stream-json', '--verbose', '--max-turns', '1'], { cwd: cwd || os.homedir(), env });
    } catch { return resolve(null); }
    const timer = setTimeout(() => finish(null), 20000);
    const lines = lineSplitter(l => {
      try { const j = JSON.parse(l); if (j.type === 'system' && j.subtype === 'init') finish(j.model || null); } catch {}
    });
    p.stdout.on('data', lines.push);
    p.stdin.end();
    p.on('error', () => finish(null));
    p.on('close', () => finish(null));
  });
}

async function detectClaudeLlm(cwd) {
  const extra = parseEnvLines(settings.extraEnv);
  const userFile = path.join(os.homedir(), '.claude', 'settings.json');
  const files = [
    { scope: '사용자', file: userFile },
    ...(cwd ? [
      { scope: '프로젝트', file: path.join(cwd, '.claude', 'settings.json') },
      { scope: '프로젝트 로컬', file: path.join(cwd, '.claude', 'settings.local.json') },
    ] : []),
    { scope: '관리형', file: MANAGED_SETTINGS },
  ].filter((f, i) => i === 0 || f.file !== userFile); // 실행 위치가 홈이면 프로젝트 설정 = 사용자 설정
  // 값마다 어디서 왔는지 기록하며 우선순위 순서대로 덮어쓴다
  const env = {};
  for (const [k, v] of Object.entries(process.env)) env[k] = { value: v, source: '서버 실행 환경변수' };
  for (const [k, v] of Object.entries(extra)) env[k] = { value: v, source: '콘솔 추가 환경변수' };
  let model = null, apiKeyHelper = null;
  const fileInfo = [];
  for (const f of files) {
    const r = await readJson(f.file);
    fileInfo.push({ scope: f.scope, path: tildify(f.file), exists: !!r, error: r?.error });
    if (!r?.json) continue;
    const src = `${f.scope} 설정 (${tildify(f.file)})`;
    for (const [k, v] of Object.entries(r.json.env || {})) env[k] = { value: String(v), source: src };
    if (r.json.model) model = { value: String(r.json.model), source: src };
    if (r.json.apiKeyHelper) apiKeyHelper = { value: '설정됨', source: src };
  }
  const items = LLM_KEYS.filter(([k]) => env[k]?.value).map(([k, label, secret]) => ({
    key: k, label, value: secret ? '설정됨 (값은 표시하지 않음)' : env[k].value, source: env[k].source,
  }));
  if (model) items.push({ key: 'model', label: 'settings 의 model', value: model.value, source: model.source });
  if (apiKeyHelper) items.push({ key: 'apiKeyHelper', label: 'apiKeyHelper', ...apiKeyHelper });

  const on = k => /^(1|true)$/i.test(env[k]?.value || '');
  const provider = on('CLAUDE_CODE_USE_BEDROCK') ? 'Amazon Bedrock' : on('CLAUDE_CODE_USE_VERTEX') ? 'Google Vertex AI'
    : env.ANTHROPIC_BASE_URL?.value && !/^https:\/\/api\.anthropic\.com\/?$/.test(env.ANTHROPIC_BASE_URL.value) ? env.ANTHROPIC_BASE_URL.value : 'Anthropic';
  const mainModel = env.ANTHROPIC_MODEL?.value || model?.value || '';
  const auth = env.ANTHROPIC_AUTH_TOKEN?.value ? '토큰' : env.ANTHROPIC_API_KEY?.value ? 'API 키' : apiKeyHelper ? 'apiKeyHelper' : '로그인 계정';
  const [cli, resolvedModel] = await Promise.all([claudeVersion(buildEnv()), probeClaudeModel(cwd, buildEnv())]);
  const shown = mainModel || (resolvedModel ? `${resolvedModel} (기본값)` : '기본 모델');
  const env0 = buildEnv();
  return {
    cwd, provider, model: mainModel, resolvedModel, auth,
    summary: `${provider} · ${shown}${provider === 'Anthropic' ? ` (${auth})` : ''}`,
    items, files: fileInfo, cli,
    // 실제로 실행되는 claude: 설정 경로 → 없으면 PATH. 후보는 PATH·네이티브·npm 전역·fnm·nvm 에서 찾은 것
    claude: { configured: settings.claudePath, used: settings.claudePath || whichCommand('claude', env0), candidates: claudeCandidates(env0) },
  };
}

// 실제로 claude -p 를 한 번 돌려 Claude Code 가 붙는 모델과 응답을 확인
function testClaude(cwd) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const out = { model: null, apiKeySource: null, ok: false, text: '', ms: 0 };
    let p;
    const err = outputCollector();
    const args = ['-p', 'Reply with exactly: ok', '--output-format', 'stream-json', '--verbose', '--max-turns', '1'];
    try { p = spawnCommand([claudeCmd(), ...args], { cwd: cwd || os.homedir(), env: buildEnv() }); } catch (e) { return resolve({ ...out, text: e.message }); }
    const timer = setTimeout(() => { out.text = '3분 안에 응답이 없어 중단했습니다'; killTree(p); }, 180000);
    const onLine = l => {
      let j; try { j = JSON.parse(l); } catch { return; }
      if (j.type === 'system' && j.subtype === 'init') { out.model = j.model || null; out.apiKeySource = j.apiKeySource || null; }
      if (j.type === 'result') { out.ok = !j.is_error && j.subtype === 'success'; out.text = String(j.result ?? j.subtype ?? '').slice(0, 300); }
    };
    const lines = lineSplitter(onLine);
    p.stdout.on('data', lines.push);
    p.stderr.on('data', err.push);
    p.stdin.end();
    p.on('error', e => { clearTimeout(timer); resolve({ ...out, text: e.code === 'ENOENT' ? 'claude 명령을 찾을 수 없습니다' : e.message }); });
    p.on('close', code => {
      clearTimeout(timer); lines.flush();
      if (!out.text) out.text = err.text().trim().slice(0, 300) || `종료 코드 ${code}`;
      resolve({ ...out, ms: Date.now() - t0 });
    });
  });
}

/* ---------- 예상 시간: 지난 실행 기록(.runs/<작업>/job.json)의 태스크 소요 시간 ---------- */
// 같은 작업 종류·역할·단계에서, 같은 하네스 명령 + 같은 LLM → 같은 하네스 명령 순으로 찾는다. 최근 20개의 중간값
async function estimateTimes({ kind, phase = '', command = '', llm = '' }) {
  const samples = [];
  const dirs = await fs.readdir(RUNS).catch(() => []);
  for (const d of dirs) {
    const r = await readJson(path.join(RUNS, d, 'job.json'));
    const j = r?.json; if (!j?.config || j.config.kind !== kind) continue;
    for (const t of j.tasks || []) {
      if (!t.startedAt || !t.endedAt || !['done', 'verify-failed'].includes(t.status)) continue;
      samples.push({ at: t.endedAt, ms: t.endedAt - t.startedAt, role: t.role || '', phase: j.config.phase || '', command: j.config.command || '', llm: j.config.llm || '' });
    }
  }
  const pick = role => {
    const base = samples.filter(x => x.role === role && (kind !== 'migrate' || x.phase === (phase || 'be')));
    for (const [basis, list] of [['같은 하네스·LLM', base.filter(x => x.command === command && x.llm === llm)], ['같은 하네스', base.filter(x => x.command === command)]]) {
      if (!list.length) continue;
      const ms = list.sort((a, b) => b.at - a.at).slice(0, 20).map(x => x.ms).sort((a, b) => a - b);
      const mid = ms.length >> 1;
      return { medianMs: ms.length % 2 ? ms[mid] : Math.round((ms[mid - 1] + ms[mid]) / 2), minMs: ms[0], maxMs: ms[ms.length - 1], n: ms.length, basis };
    }
    return null;
  };
  return kind === 'learn' ? { file: pick('file'), merge: pick('merge') } : { file: pick('') };
}

/* ---------- 유틸 ---------- */
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};
async function readBody(req) {
  // 청크를 모았다가 한 번에 UTF-8 로 (청크 경계에서 한글이 잘려 깨지지 않게)
  const parts = []; let n = 0;
  for await (const c of req) { parts.push(c); n += c.length; if (n > 6e6) throw new Error('요청이 너무 큽니다'); }
  const s = Buffer.concat(parts).toString('utf8');
  return s ? JSON.parse(s) : {};
}
// 모르는 치환자는 빈 문자열로 (문서에 {{note}} 같은 글자가 남지 않게). unknown 을 주면 이름을 모아 실행 로그에 경고한다
const fill = (tpl, vars, unknown) => String(tpl).replace(/\{\{(\w+)\}\}/g, (m, k) => {
  if (k in vars) return String(vars[k] ?? '');
  unknown?.add(k); return '';
});
const inside = (root, rel) => {
  const abs = path.resolve(root, rel);
  if (abs !== root && !abs.startsWith(root + path.sep)) throw new Error('허용되지 않은 경로');
  return abs;
};
// 셸 없이 실행하기 위한 명령 템플릿 분해: 따옴표·역슬래시 지원
// Windows 는 역슬래시가 경로 구분자라 따옴표 앞에서만 이스케이프로 본다 (C:\tools\aider.exe 를 그대로 쓸 수 있게)
const escapes = next => !IS_WIN || next === '"' || next === "'";
function tokenize(s) {
  const out = []; let cur = '', q = null, has = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === q) q = null;
      else if (c === '\\' && q === '"' && i + 1 < s.length && escapes(s[i + 1])) cur += s[++i];
      else cur += c;
    } else if (c === '"' || c === "'") { q = c; has = true; }
    else if (/\s/.test(c)) { if (cur || has) { out.push(cur); cur = ''; has = false; } }
    else if (c === '\\' && i + 1 < s.length && escapes(s[i + 1])) cur += s[++i];
    else cur += c;
  }
  if (q) throw new Error('명령 템플릿의 따옴표가 닫히지 않았습니다');
  if (cur || has) out.push(cur);
  if (!out.length) throw new Error('명령이 비어 있습니다');
  return out;
}
const shownArg = a => {
  const one = a.length > 80 ? a.slice(0, 77).replace(/\s+/g, ' ') + '…' : a;
  if (!/[\s'"]/.test(one)) return one;
  return IS_WIN ? `"${one.replace(/"/g, '\\"')}"` : `'${one.replace(/'/g, "'\\''")}'`;
};

async function walk(root, { exts = null, limit = 20000, since = 0, include = null, dirs = null } = {}) {
  const files = []; const counts = {}; let total = 0;
  const skipped = []; // 이름 때문에 건너뛴 폴더 (빌드 결과물로 봄)
  async function go(dir) {
    let ents; try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (total >= limit) return;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name.startsWith('.')) continue;
        if (SKIP_DIRS.has(e.name) && !include?.has(p)) { skipped.push(p); continue; }
        await go(p); continue;
      }
      if (!e.isFile()) continue;
      total++;
      const ext = path.extname(e.name).toLowerCase() || '(없음)';
      counts[ext] = (counts[ext] || 0) + 1;
      if (exts && !exts.includes(ext)) continue;
      const st = await fs.stat(p);
      files.push({ rel: posix(path.relative(root, p)), size: st.size, mtime: st.mtimeMs, changed: since ? st.mtimeMs >= since : undefined });
    }
  }
  // dirs: AS-IS 안의 일부 폴더만 훑기. 경로(rel)는 여전히 AS-IS 루트 기준
  for (const d of dirs?.length ? dirs : [root]) await go(d);
  files.sort((a, b) => a.rel.localeCompare(b.rel));
  return { files, counts, total, truncated: total >= limit, skipped };
}

/** 스캔 대상 폴더 해석. 쉼표·줄바꿈 구분
 *  - 이름만 (apx3): AS-IS 아래 어느 깊이든 그 이름의 폴더 전부 (WebContent/apx3, WebContent/WEB-INF/jsp/apx3 …)
 *  - 경로 (WebContent/apx3, AS-IS 안 절대 경로): 그 폴더 하나
 *  반환: AS-IS 기준 상대 경로 목록. 다른 대상 안에 들어 있는 폴더는 뺀다. strict 면 못 찾은 항목을 오류로 */
async function resolveScanDirs(asis, v, { strict = false } = {}) {
  const list = (Array.isArray(v) ? v : String(v || '').split(/[,\n]/)).map(x => String(x).trim().replace(/[\\/]+$/, '')).filter(x => x && x !== '.');
  const found = [];
  const names = new Set();
  for (const t of list) {
    if (!/[\\/]/.test(t) && !t.startsWith('~')) { names.add(t); continue; }
    const abs = path.resolve(asis, t);
    const rel = posix(path.relative(asis, abs));
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`스캔 대상 폴더는 AS-IS 안이어야 합니다: ${t}`);
    if (strict && !(await fs.stat(abs).catch(() => null))?.isDirectory()) throw new Error(`스캔 대상 폴더가 없습니다: ${t} (AS-IS 기준)`);
    found.push(rel);
  }
  if (names.size) {
    const hit = new Set();
    let seen = 0;
    const go = async (dir, depth) => {
      if (depth > 12 || ++seen > 50000) return;
      let ents; try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (!e.isDirectory() || e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
        const p = path.join(dir, e.name);
        if (names.has(e.name)) { hit.add(e.name); found.push(posix(path.relative(asis, p))); continue; } // 대상 안은 더 볼 필요 없음
        await go(p, depth + 1);
      }
    };
    await go(asis, 0);
    const missing = [...names].filter(n => !hit.has(n));
    if (strict && missing.length) throw new Error(`AS-IS 안에 이 이름의 폴더가 없습니다: ${missing.join(', ')}`);
  }
  // 중복·포함 관계 정리 (WebContent/apx3 와 WebContent/apx3/pm 이 같이 있으면 앞의 것만)
  const uniq = [...new Set(found)].sort();
  return uniq.filter(d => !uniq.some(o => o !== d && d.startsWith(o + '/')));
}

/** 스캔 대상 폴더가 있으면 프롬프트 {{context}} 끝에 붙이는 안내 */
const scopeNote = dirs => dirs?.length ? `주 이관 대상 폴더 (AS-IS 기준): ${dirs.join(', ')}
- 같은 이름의 JSP·Java·XML·JS가 다른 폴더에도 있을 수 있다. 파일은 항상 AS-IS 기준 전체 경로로 확인하고, 이름만 같은 다른 폴더의 파일과 섞지 않는다.
- 여러 후보가 있으면 대상 JSP와 같은 폴더 쪽(${dirs.join(', ')})을 우선한다.
- 공통 Java·DAO·XML·include는 대상 폴더 밖에 있을 수 있으니 AS-IS 전체에서 찾는다.` : '';

/** 건너뛴 폴더 안에 대상 확장자 파일이 몇 개 있는지 — node_modules 처럼 화면이 있을 리 없는 곳은 안 본다 */
const NEVER_SCREENS = new Set(['node_modules', '.git', '.svn', '.idea', '.gradle', '.vscode']);
async function countSkipped(root, dirs, exts) {
  const out = [];
  for (const dir of dirs) {
    if (NEVER_SCREENS.has(path.basename(dir))) continue;
    let n = 0, seen = 0;
    const go = async d => {
      let ents; try { ents = await fs.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (++seen > 20000) return;
        if (e.isDirectory()) { if (!NEVER_SCREENS.has(e.name)) await go(path.join(d, e.name)); }
        else if (e.isFile() && exts.includes(path.extname(e.name).toLowerCase())) n++;
      }
    };
    await go(dir);
    if (n) out.push({ rel: posix(path.relative(root, dir)), count: n });
  }
  return out;
}

/* include 조각 찾기: 다른 JSP 가 <%@ include file %> · <jsp:include page> · <c:import url> 로 불러 쓰는 파일 */
const INCLUDE_RES = [
  /<%@\s*include\s+file\s*=\s*["']([^"']+)["']/gi,
  /<jsp:include\s[^>]*?page\s*=\s*["']([^"']+)["']/gi,
  /<c:import\s[^>]*?url\s*=\s*["']([^"']+)["']/gi,
];
async function markFragments(root, files) {
  const byRel = new Map(files.map(f => [f.rel, f]));
  const resolve = (from, target) => {
    if (/^[a-z]+:|\$\{|<%=/i.test(target)) return []; // 외부 주소·동적 경로는 모름
    const t = target.split(/[?#]/)[0].replace(/\\/g, '/');
    if (!t) return [];
    if (!t.startsWith('/')) {
      const rel = path.posix.normalize(path.posix.join(path.posix.dirname(from), t));
      if (byRel.has(rel)) return [rel];
    }
    // "/WEB-INF/…" 는 웹 루트 기준인데 웹 루트 폴더 이름은 프로젝트마다 다르니 끝부분으로 찾는다
    // 같은 경로가 여러 앱 폴더에 있으면(apx3/common/…, apx4/common/…) 부르는 JSP와 앞부분 폴더가 가장 많이 겹치는 것만
    const tail = '/' + t.replace(/^\/+/, '');
    const hits = files.filter(f => ('/' + f.rel).endsWith(tail)).map(f => f.rel);
    if (hits.length < 2) return hits;
    const shared = rel => { const a = from.split('/'), b = rel.split('/'); let i = 0; while (i < a.length - 1 && i < b.length - 1 && a[i] === b[i]) i++; return i; };
    const best = Math.max(...hits.map(shared));
    return hits.filter(h => shared(h) === best);
  };
  for (const f of files) {
    if (f.size > 1024 * 1024) continue;
    let text; try { text = await fs.readFile(path.join(root, f.rel), 'utf8'); } catch { continue; }
    for (const re of INCLUDE_RES) {
      for (const m of text.matchAll(re)) {
        for (const rel of resolve(f.rel, m[1])) {
          if (rel === f.rel) continue;
          const t = byRel.get(rel);
          t.includedBy ??= [];
          if (!t.includedBy.includes(f.rel)) t.includedBy.push(f.rel);
        }
      }
    }
  }
  for (const f of files) if (f.includedBy) { f.includedCount = f.includedBy.length; f.includedBy = f.includedBy.slice(0, 5); }
}

/* ---------- 규칙 파일 ---------- */
// 공통 규칙에 붙일 파일·폴더. 폴더는 글 파일만 골라 읽고, 크기는 프롬프트가 넘치지 않게 제한
const RULE_EXTS = new Set(['.md', '.mdc', '.markdown', '.txt', '.rst', '.adoc', '.yml', '.yaml', '.json', '.xml', '.properties', '.toml', '.ini', '.conf',
  '.java', '.kt', '.ts', '.tsx', '.js', '.jsx', '.sql', '.html', '.css', '.scss', '.gradle', '.kts']);
const RULE_NAMES = new Set(['.cursorrules', '.windsurfrules', '.editorconfig', '.clinerules']);
const RULE_MAX_FILE = 256 * 1024, RULE_MAX_TOTAL = 1024 * 1024, RULE_MAX_FILES = 200;
const PROJECT_RULES = path.join(DIR, 'docs', 'migration', 'rules');
const isRuleFile = name => RULE_NAMES.has(name) || RULE_EXTS.has(path.extname(name).toLowerCase());

/** 규칙 경로 하나를 살펴본다: 파일이면 그 파일, 폴더면 안의 글 파일 목록 */
async function inspectRulePath(p) {
  const raw = String(p || '').trim();
  const abs = path.resolve(raw.startsWith('~') ? os.homedir() + raw.slice(1) : raw);
  const st = raw ? await fs.stat(abs).catch(() => null) : null;
  if (!st) return { path: abs, kind: 'missing', files: [], skipped: 0, error: '없는 경로입니다' };
  if (st.isFile()) return { path: abs, kind: 'file', files: [{ rel: path.basename(abs), size: st.size }], skipped: 0 };
  if (!st.isDirectory()) return { path: abs, kind: 'missing', files: [], skipped: 0, error: '파일도 폴더도 아닙니다' };
  const files = []; let skipped = 0;
  async function go(dir) {
    let ents; try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (files.length >= RULE_MAX_FILES) return;
      const q = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) await go(q); continue; }
      if (!e.isFile()) continue;
      if (!isRuleFile(e.name)) { skipped++; continue; }
      files.push({ rel: path.relative(abs, q), size: (await fs.stat(q)).size });
    }
  }
  await go(abs);
  files.sort((a, b) => a.rel.localeCompare(b.rel));
  return { path: abs, kind: 'dir', files, skipped, truncated: files.length >= RULE_MAX_FILES };
}

/** 규칙 출처들을 한 덩어리 글로 — 경로는 지금 읽고, 브라우저에서 넣은 파일은 받은 내용 그대로 */
async function resolveRuleSources(sources) {
  const parts = [], summary = [];
  let total = 0, skipped = 0;
  const add = (label, text) => {
    if (text.includes('\0') || text.length > RULE_MAX_FILE) { skipped++; return false; }
    if (total + text.length > RULE_MAX_TOTAL) { skipped++; return false; }
    total += text.length;
    parts.push(`## 규칙 파일: ${label}\n${text.trim()}`);
    return true;
  };
  for (const s of Array.isArray(sources) ? sources.slice(0, 50) : []) {
    let n = 0;
    if (s?.kind === 'path' && String(s.path || '').trim()) {
      const r = await inspectRulePath(String(s.path).trim());
      if (r.error) throw new Error(`규칙 경로를 읽을 수 없습니다: ${r.path} (${r.error})`);
      for (const f of r.files) {
        const abs = r.kind === 'file' ? r.path : path.join(r.path, f.rel);
        if (f.size > RULE_MAX_FILE) { skipped++; continue; }
        if (add(abs, await fs.readFile(abs, 'utf8'))) n++;
      }
      summary.push({ label: s.label || r.path, files: n });
    }
  }
  return { text: parts.join('\n\n'), summary, chars: total, skipped };
}

/* ---------- JSP 분석 (노트: 콘솔 .profiles/<AS-IS별>/screens/<JSP>/, 라운드: 같은 폴더 rounds/) ---------- */
// 분석 결과는 AS-IS에 대한 것이라 콘솔 안에 AS-IS별로 둔다(프로필과 같은 폴더). 같은 AS-IS를 다시 고르면 지난 분석이 그대로 보인다.
// AS-IS는 읽기만, TO-BE에는 코드 작성 결과만
// 라운드 하나 = 작업 하나 = 파일별 학습 태스크 n개 + 종합 태스크 1개. 결과는 모두 md, 메타는 rounds/rN/round.json
// 프로필(승인된 것)은 지금처럼 콘솔 .profiles/<AS-IS별>/asis-profile.md, 이전 프로필은 그 옆 profile-history/rN.md
const LEARN_MAX_FILES = 10;
const LEARN_TOOLS = 'Read,Glob,Grep,Write';
/** BE 단계: 묶음 폴더에만 쓴다(TO-BE·AS-IS는 읽기). 빌드는 삽입 뒤 하네스가 돌린다 */
const BE_TOOLS = 'Read,Glob,Grep,Edit,Write';
/** 분석 결과 폴더: 콘솔 .profiles/<AS-IS별>/ (screens/<JSP>/note-rN.md, rounds/rN/, 프로필과 같은 곳) */
const analysisPaths = asis => {
  const root = profilePaths(asis).dir;
  return { root, screens: path.join(root, 'screens'), rounds: path.join(root, 'rounds') };
};
/** 잠깐 썼던 위치 AS-IS/.harness/ — moveAnalysis 가 콘솔로 옮긴다 */
const asisHarness = asis => path.join(path.resolve(asis), '.harness');
/** TO-BE/.harness/: 코드 작성 기록(migrated.json)·BE 인계 문서(screens/<JSP>/handoff.md). learn/rounds 등은 예전 분석 위치 — moveAnalysis 가 콘솔로 옮긴다 */
const learnPaths = tobe => {
  const harness = path.join(tobe, '.harness'), root = path.join(harness, 'learn');
  return { harness, root, rounds: path.join(root, 'rounds'), migrated: path.join(harness, 'migrated.json'), screens: path.join(harness, 'screens'),
    // 더 예전 위치 — migrateOldLayout 이 screens/ 로 옮긴다
    oldNotes: path.join(root, 'notes'), oldHandoff: path.join(harness, 'handoff') };
};
const posix = p => p.split(path.sep).join('/');

/* ---------- JSP 하나 = 폴더 하나 (<분석 폴더 또는 TO-BE/.harness>/screens/<JSP 경로>/) ----------
   분석 폴더 note-rN.md   라운드 N에서 쓴 분석 노트. 가장 최근에 통과한 것이 코드 작성 때 {{note}} 로 들어간다
   TO-BE 쪽  handoff.md   BE 인계 문서 (BE가 쓰고 FE가 읽는다)
   같은 내용을 두 군데 두지 않는다: 라운드 폴더에는 노트 사본을 두지 않고 round.json 에 어떤 JSP를 했는지만 남긴다 */
const screenRel = file => posix(path.normalize(String(file))).replace(/^\/+/, '');
const screenDir = (tobe, file) => inside(learnPaths(tobe).screens, screenRel(file));
const notePathOf = (asis, file, roundId) => path.join(inside(analysisPaths(asis).screens, screenRel(file)), `note-${roundId}.md`);
/** 예전 위치(TO-BE)의 노트 — 옮길 때만 */
const legacyNotePath = (tobe, file, roundId) => path.join(screenDir(tobe, file), `note-${roundId}.md`);
const screenDocRel = (file, name) => `.harness/screens/${screenRel(file)}/${name}`;
/** 파일 → 가장 최근에 통과한 노트의 라운드 id (라운드 목록은 최신이 앞) */
const latestNoteRounds = rounds => {
  const m = {};
  for (const r of rounds) for (const n of r.notes || []) if (n.ok && !m[posix(n.file)]) m[posix(n.file)] = r.id;
  return m;
};

/** 예전 저장 구조(learn/rounds/rN/notes/, learn/notes/, handoff/)를 screens/<JSP>/ 로 한 번 옮긴다. 옮긴 뒤 빈 폴더는 지운다 */
const migratedLayouts = new Set();
async function mdFiles(dir) {
  const out = [];
  const go = async d => {
    for (const e of await fs.readdir(d, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) await go(p); else if (e.isFile() && e.name.endsWith('.md')) out.push(p);
    }
  };
  await go(dir);
  return out;
}
async function removeEmptyDirs(dir) {
  const ents = await fs.readdir(dir, { withFileTypes: true }).catch(() => null);
  if (!ents) return;
  for (const e of ents) if (e.isDirectory()) await removeEmptyDirs(path.join(dir, e.name));
  if (!(await fs.readdir(dir).catch(() => ['x'])).length) await fs.rmdir(dir).catch(() => {});
}
async function migrateOldLayout(tobe) {
  if (!tobe || migratedLayouts.has(tobe)) return;
  migratedLayouts.add(tobe);
  const L = learnPaths(tobe);
  const move = async (from, to) => {
    if (await exists(to)) return false;
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.rename(from, to);
    return true;
  };
  let moved = 0;
  try {
    // 라운드별 노트 사본 → note-rN.md
    for (const id of await fs.readdir(L.rounds).catch(() => [])) {
      if (!/^r\d+$/.test(id)) continue;
      const dir = path.join(L.rounds, id, 'notes');
      for (const f of await mdFiles(dir)) if (await move(f, legacyNotePath(tobe, posix(path.relative(dir, f)).replace(/\.md$/, ''), id))) moved++;
      await removeEmptyDirs(dir);
    }
    // 최신본(learn/notes/): 사람이 고쳤을 수 있으니 그 라운드 노트와 다르면 최신본 내용을 남긴다
    const rounds = (await fs.readdir(L.rounds).catch(() => [])).filter(id => /^r\d+$/.test(id));
    const metas = (await Promise.all(rounds.map(id => fs.readFile(path.join(L.rounds, id, 'round.json'), 'utf8').then(JSON.parse).catch(() => null)))).filter(Boolean).sort((a, b) => b.n - a.n);
    const latest = latestNoteRounds(metas);
    for (const f of await mdFiles(L.oldNotes)) {
      const file = posix(path.relative(L.oldNotes, f)).replace(/\.md$/, '');
      const id = latest[file];
      if (!id) continue; // 어느 라운드 것인지 모르면 그대로 둔다
      const to = legacyNotePath(tobe, file, id);
      const text = await fs.readFile(f, 'utf8');
      if ((await fs.readFile(to, 'utf8').catch(() => null)) !== text) { await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, text); }
      await fs.rm(f, { force: true });
      moved++;
    }
    await removeEmptyDirs(L.oldNotes);
    // BE 인계 문서 → handoff.md
    for (const f of await mdFiles(L.oldHandoff)) if (await move(f, path.join(screenDir(tobe, posix(path.relative(L.oldHandoff, f)).replace(/\.md$/, '')), 'handoff.md'))) moved++;
    await removeEmptyDirs(L.oldHandoff);
    if (moved) console.log(`저장 구조 정리: ${moved}개 문서를 ${posix(path.relative(tobe, L.screens))}/<JSP 경로>/ 로 옮겼습니다 (${tobe})`);
  } catch (e) {
    console.error('저장 구조 정리 실패:', e.message);
  }
}
const roundDir = (asis, id) => {
  if (!/^r\d+$/.test(id)) throw new Error('라운드 번호가 잘못되었습니다');
  return path.join(analysisPaths(asis).rounds, id);
};
const roundFiles = (asis, id) => {
  const dir = roundDir(asis, id);
  return { dir, meta: path.join(dir, 'round.json'), summary: path.join(dir, 'summary.md'), proposed: path.join(dir, 'profile.proposed.md'), base: path.join(dir, 'profile.base.md') };
};
const sha = s => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const exists = p => fs.stat(p).then(() => true, () => false);

async function readRound(asis, id) {
  const r = JSON.parse(await fs.readFile(roundFiles(asis, id).meta, 'utf8').catch(() => 'null'));
  if (!r) throw new Error(`라운드가 없습니다: ${id}`);
  // 서버가 실행 중에 꺼졌으면 '실행 중'으로 남는다 → 노트가 있으면 종합 실패(종합만 다시 실행 가능), 없으면 실패
  if (r.status === 'running' && jobs.get(r.jobId)?.status !== 'running' && jobs.get(r.jobId)?.status !== 'queued') {
    r.status = r.notes?.some(n => n.ok) ? 'merge-failed' : 'failed'; r.interrupted = true;
    await writeRound(asis, r);
  }
  return r;
}
// 같은 라운드에 태스크 여러 개가 동시에 쓰므로 파일 쓰기는 한 줄로 세운다
let roundWrites = Promise.resolve();
function writeRound(asis, r) {
  r.updatedAt = Date.now();
  const text = JSON.stringify(r, null, 2);
  const f = roundFiles(asis, r.id);
  roundWrites = roundWrites.then(() => fs.mkdir(f.dir, { recursive: true })).then(() => fs.writeFile(f.meta, text)).catch(() => {});
  return roundWrites;
}
async function listRounds(asis) {
  if (!asis) return [];
  const ents = await fs.readdir(analysisPaths(asis).rounds).catch(() => []);
  const out = [];
  for (const id of ents) if (/^r\d+$/.test(id)) out.push(await readRound(asis, id).catch(() => null));
  return out.filter(Boolean).sort((a, b) => b.n - a.n);
}
const nextRoundNo = async asis => (await listRounds(asis)).reduce((m, r) => Math.max(m, r.n), 0) + 1;

/** 옮기기: 같은 드라이브면 rename, 다른 드라이브(EXDEV)면 복사 후 지운다 */
async function moveAcross(from, to) {
  await fs.mkdir(path.dirname(to), { recursive: true });
  try { await fs.rename(from, to); }
  catch (e) {
    if (e.code !== 'EXDEV') throw e;
    await fs.cp(from, to, { recursive: true, errorOnExist: true, force: false });
    await fs.rm(from, { recursive: true, force: true });
  }
}
/** 라운드 폴더 하나와 그 노트를 분석 폴더로. 같은 번호가 이미 있으면 그대로 두고 false */
async function moveRound(fromDir, id, a, notePath) {
  if (await exists(roundDir(a, id))) return null;
  const meta = JSON.parse(await fs.readFile(path.join(fromDir, 'round.json'), 'utf8').catch(() => 'null'));
  await moveAcross(fromDir, roundDir(a, id));
  let notes = 0;
  for (const n of meta?.notes || []) {
    const src = notePath(n.file, id), dst = notePathOf(a, n.file, id);
    if (await exists(src) && !(await exists(dst))) { await moveAcross(src, dst); notes++; }
  }
  return notes;
}
/**
 * 예전 위치의 분석 결과(라운드·노트)를 콘솔 분석 폴더로 한 번 옮긴다
 *  - AS-IS/.harness/ (잠깐 쓰던 위치): 전부 옮기고, 비면 .harness/ 폴더도 지운다
 *  - TO-BE/.harness/learn/rounds/ + screens/<JSP>/note-*.md: 이 AS-IS로 분석한 라운드만. BE 인계 문서는 TO-BE에 남는다
 * 같은 번호가 이미 콘솔에 있으면 그 라운드는 그대로 둔다
 */
const movedStores = new Map(); // 같은 쌍을 동시에 부르면 같은 이동을 기다린다
function moveAnalysis(asis, tobe) {
  if (!asis) return Promise.resolve();
  const a = path.resolve(asis), t = tobe ? path.resolve(tobe) : '', key = `${a}\n${t}`;
  if (!movedStores.has(key)) movedStores.set(key, moveAnalysisOnce(a, t === a ? '' : t));
  return movedStores.get(key);
}
async function moveAnalysisOnce(a, t) {
  let rounds = 0, notes = 0;
  const kept = [];
  const take = async (dir, id, notePath) => {
    const n = await moveRound(dir, id, a, notePath);
    if (n == null) kept.push(`${id} (${dir})`); else { rounds++; notes += n; }
  };
  try {
    const H = asisHarness(a);
    if (await exists(H)) {
      for (const id of await fs.readdir(path.join(H, 'rounds')).catch(() => [])) if (/^r\d+$/.test(id)) await take(path.join(H, 'rounds', id), id, (file, rid) => path.join(inside(path.join(H, 'screens'), screenRel(file)), `note-${rid}.md`));
      // 라운드 기록 없이 남은 노트도 옮긴다
      for (const f of await mdFiles(path.join(H, 'screens'))) {
        const rel = posix(path.relative(path.join(H, 'screens'), f)), m = rel.match(/^(.+)\/note-(r\d+)\.md$/);
        if (m && !(await exists(notePathOf(a, m[1], m[2])))) { await moveAcross(f, notePathOf(a, m[1], m[2])); notes++; }
      }
      await removeEmptyDirs(H);
    }
    if (t) {
      await migrateOldLayout(t);
      const L = learnPaths(t);
      for (const id of await fs.readdir(L.rounds).catch(() => [])) {
        if (!/^r\d+$/.test(id)) continue;
        const meta = JSON.parse(await fs.readFile(path.join(L.rounds, id, 'round.json'), 'utf8').catch(() => 'null'));
        if (!meta || (meta.asis && path.resolve(meta.asis) !== a)) continue; // 다른 AS-IS로 분석한 기록은 그대로
        await take(path.join(L.rounds, id), id, (file, rid) => legacyNotePath(t, file, rid));
      }
      await removeEmptyDirs(L.root);
      await removeEmptyDirs(L.screens);
    }
    if (rounds || notes) { await registerAsis(a); console.log(`분석 결과 이동: 라운드 ${rounds}개·노트 ${notes}개를 ${analysisPaths(a).root} 로 옮겼습니다`); }
    if (kept.length) console.log(`분석 결과 이동: 콘솔에 같은 번호가 있어 남겨 둔 라운드 ${kept.join(', ')}`);
  } catch (e) {
    console.error('분석 결과 이동 실패:', e.message);
  }
}

/** "## 5. 다음 라운드 추천" 섹션의 백틱 경로 중 AS-IS에 있는 것 */
async function recommendFrom(summary, asis) {
  const m = String(summary || '').match(/^##\s*5\.[^\n]*\n([\s\S]*?)(?=^##\s*\d+\.|(?![\s\S]))/m);
  return m ? (await citedPaths(m[1], asis)).found.map(p => p.replace(/^\/+/, '')) : [];
}

/** 폴더의 .harness/ 밖 파일 상태 (walk 는 점으로 시작하는 폴더를 건너뛴다) — 분석 태스크가 AS-IS를, 코드 작성이 TO-BE를 어떻게 바꿨는지 보려고 */
async function tobeSnapshot(tobe) {
  const w = await walk(tobe, { limit: 20000 });
  return new Map(w.files.map(f => [f.rel, `${f.mtime}:${f.size}`]));
}
function snapshotDiff(a, b) {
  const changed = [];
  for (const [k, v] of b) if (a.get(k) !== v) changed.push(k);
  for (const k of a.keys()) if (!b.has(k)) changed.push(k);
  return changed;
}

/** 학습 태스크는 읽기 도구 + Write 만: --allowedTools 값을 바꾼다 (Claude Code 명령일 때) */
function restrictTools(argv, tools = LEARN_TOOLS) {
  let changed = false;
  const out = argv.map((a, i) => {
    if (/^--allowed-?[Tt]ools=/.test(a)) { changed = true; return a.replace(/=.*$/, '=' + tools); }
    if (i > 0 && /^--allowed-?[Tt]ools$/.test(argv[i - 1])) { changed = true; return tools; }
    return a;
  });
  return { argv: out, changed };
}

/** 화면 매핑 입력에서 이 JSP에 해당하는 줄 (왼쪽이 JSP 경로: "web/a.jsp → frontend/src/pages/a" / "=" / 탭) */
function screenLines(map, file) {
  const f = posix(file).replace(/^\/+/, '');
  return String(map || '').split(/\r?\n/).filter(line => {
    const t = line.trim(); if (!t || t.startsWith('#')) return false;
    const left = t.split(/\s*(?:→|=>|->|=|\t|\s)\s*/)[0].replace(/^\/+/, '');
    return left && (left === f || f.endsWith('/' + left));
  }).join('\n');
}

/* ---------- 코드 작성 단계 기록 (TO-BE/.harness/migrated.json) ---------- */
// 파일마다 { be: {at, jobId}, confirmed: at, fe: {at, jobId} }. BE 완료 → 사람이 확인 → FE 실행
// 단계를 나누기 전 기록({at, jobId})은 legacy(한 번에 BE+FE)로 읽는다
const PHASES = ['be', 'fe'];
const handoffPath = (tobe, file) => path.join(screenDir(tobe, file), 'handoff.md');
async function readCodeLog(tobe) {
  const m = JSON.parse(await fs.readFile(learnPaths(tobe).migrated, 'utf8').catch(() => '{}'));
  for (const [k, v] of Object.entries(m)) if (v && typeof v.at === 'number' && !v.be && !v.fe) m[k] = { legacy: { at: v.at, jobId: v.jobId } };
  return m;
}
let migratedWrites = Promise.resolve();
/** fn(log) 로 고치고 저장. 한 줄로 세워 동시 태스크가 서로 덮어쓰지 않게 */
function updateCodeLog(tobe, fn) {
  const L = learnPaths(tobe);
  const run = migratedWrites.then(async () => {
    const m = await readCodeLog(tobe);
    const out = fn(m);
    await fs.mkdir(L.harness, { recursive: true });
    await fs.writeFile(L.migrated, JSON.stringify(m, null, 2));
    return out;
  });
  migratedWrites = run.catch(() => {});
  return run;
}
/** 단계 완료. BE를 다시 하면 확인은 풀린다(사람이 새 결과를 다시 봐야 FE를 돌릴 수 있게) */
const markPhase = (tobe, file, jobId, phase, bundle) => updateCodeLog(tobe, m => {
  const e = (m[posix(file)] ||= {});
  e[phase] = { at: Date.now(), jobId, ...(bundle && { bundle }) };
  if (phase === 'be') { delete e.confirmed; delete e.inserted; }
}).catch(() => {});
/** BE 확인 / 확인 취소. BE 완료 기록이 있는 파일만. 반환: 바뀐 파일 수와 건너뛴 파일 */
const confirmBe = (tobe, files, on) => updateCodeLog(tobe, m => {
  let changed = 0; const skipped = [];
  for (const f of files.map(x => posix(String(x)))) {
    const e = m[f];
    if (!e?.be) { skipped.push(f); continue; }
    if (on && !e.confirmed) { e.confirmed = Date.now(); changed++; }
    if (!on && e.confirmed) { delete e.confirmed; changed++; }
  }
  return { changed, skipped };
});
/* ---------- BE 묶음 (콘솔 .profiles/<AS-IS별>/screens/<JSP>/be/bN/) ----------
   BE는 TO-BE에 쓰지 않고 묶음을 만든다 → 사람이 API마다 확인하고 API ID를 넣는다 → TO-BE에 삽입(충돌 검사·백업) → FE
   files/<TO-BE 상대 경로>  Controller·Service·Mapper·XML·DTO (TO-BE에 이미 있던 파일은 메서드를 더한 완성본)
   handoff.md · apis.json   BE 인계 문서 · API 목록(API ID 포함)
   manifest.json            대상 TO-BE, 파일마다 새 파일/수정·생성 때 TO-BE 원본 해시, 삽입 기록
   backup/<상대 경로>        삽입 때 덮어쓴 TO-BE 원본 (되돌리기용) */
const bundleRoot = (asis, file) => path.join(inside(analysisPaths(asis).screens, screenRel(file)), 'be');
function bundlePaths(asis, file, id) {
  if (!/^b\d+$/.test(String(id))) throw new Error('묶음 번호가 잘못되었습니다');
  const dir = path.join(bundleRoot(asis, file), id);
  return { id, dir, files: path.join(dir, 'files'), handoff: path.join(dir, 'handoff.md'), apis: path.join(dir, 'apis.json'), manifest: path.join(dir, 'manifest.json'), backup: path.join(dir, 'backup') };
}
const readJsonOr = async (p, fallback) => JSON.parse(await fs.readFile(p, 'utf8').catch(() => 'null')) ?? fallback;
const writeJson = (p, v) => fs.writeFile(p, JSON.stringify(v, null, 2));
/** 폴더 아래 모든 파일의 상대 경로 (점 폴더 포함, 건너뛰는 것 없음) */
async function listFilesRel(root, dir = root, out = []) {
  for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await listFilesRel(root, p, out); else if (e.isFile()) out.push(posix(path.relative(root, p)));
  }
  return out.sort();
}
async function listBundles(asis, file) {
  const out = [];
  for (const id of await fs.readdir(bundleRoot(asis, file)).catch(() => [])) {
    if (!/^b\d+$/.test(id)) continue;
    out.push(await readJsonOr(bundlePaths(asis, file, id).manifest, null) || { id, n: Number(id.slice(1)), status: 'running', files: [] });
  }
  return out.sort((a, b) => b.n - a.n);
}
async function newBundle(asis, file) {
  const n = (await listBundles(asis, file)).reduce((m, b) => Math.max(m, b.n), 0) + 1;
  const B = bundlePaths(asis, file, `b${n}`);
  await fs.mkdir(B.files, { recursive: true });
  return { ...B, n };
}
/** 묶음 파일 하나의 지금 상태: ok(그대로 넣으면 됨) · same(이미 같은 내용) · exists(새 파일인데 TO-BE에 다른 내용) · changed(생성 뒤 TO-BE 원본이 바뀜) · missing(고칠 원본이 없음) */
function fileState(f, current) {
  if (current != null && hashText(current) === f.hash) return 'same';
  if (f.kind === 'add') return current == null ? 'ok' : 'exists';
  if (current == null) return 'missing';
  return hashText(current) === f.baseHash ? 'ok' : 'changed';
}
const CONFLICT = new Set(['exists', 'changed', 'missing']);
/** 생성 뒤 manifest: files/ 를 훑어 새 파일·수정을 가르고 TO-BE 원본 해시를 남긴다 */
async function writeBundleManifest(job, t, B, status) {
  const c = job.config, files = [];
  for (const rel of await listFilesRel(B.files)) {
    const content = await fs.readFile(path.join(B.files, rel), 'utf8');
    const cur = await fs.readFile(inside(c.tobe, rel), 'utf8').catch(() => null);
    files.push({ rel, kind: cur == null ? 'add' : 'modify', hash: hashText(content), ...(cur != null && { baseHash: hashText(cur) }) });
  }
  const m = { id: B.id, n: B.n, file: posix(t.file), asis: c.asis, tobe: c.tobe, jobId: job.id, createdAt: Date.now(), status, files };
  await writeJson(B.manifest, m);
  return m;
}
/** 묶음 안 Controller 원문 (묶음에 없으면 TO-BE) */
const controllerSource = async (B, tobe, rel) => rel ? (await fs.readFile(inside(B.files, rel), 'utf8').catch(() => null)) ?? (tobe ? await fs.readFile(inside(tobe, rel), 'utf8').catch(() => null) : null) : null;

/** 확인 팝업용: API마다 Controller 메서드 코드·API ID, 파일마다 묶음 내용과 지금 TO-BE 내용·상태 */
async function bundleDetail(asis, file, id, tobe) {
  const B = bundlePaths(asis, file, id);
  const m = await readJsonOr(B.manifest, null);
  if (!m) throw new Error(`묶음이 없거나 아직 만드는 중입니다: ${id}`);
  const target = tobe ? path.resolve(tobe) : m.tobe;
  const files = [];
  for (const f of m.files || []) {
    const content = await fs.readFile(path.join(B.files, f.rel), 'utf8').catch(() => '');
    const current = target ? await fs.readFile(inside(target, f.rel), 'utf8').catch(() => null) : null;
    files.push({ ...f, content, current, state: fileState(f, current) });
  }
  const apis = [];
  for (const [i, a] of (await readJsonOr(B.apis, [])).entries?.() ?? []) {
    const src = await controllerSource(B, target, a?.controller);
    apis.push({ ...a, index: i, code: src && a?.handler ? extractMethod(src, a.handler) : '', apiId: a?.apiId || (src && a?.handler ? readOperationId(src, a.handler) : '') });
  }
  const handoff = await exists(B.handoff);
  return { ...m, target, files, apis, handoffRel: handoff ? posix(path.relative(analysisPaths(asis).root, B.handoff)) : null, conflicts: files.filter(f => CONFLICT.has(f.state)).map(f => ({ rel: f.rel, state: f.state })) };
}

/** API ID 저장: apis.json 에 남기고 묶음의 Controller @Operation(operationId) 에 넣는다 (삽입 전에만) */
async function saveApiIds(asis, file, id, ids) {
  const B = bundlePaths(asis, file, id);
  const m = await readJsonOr(B.manifest, null);
  if (!m) throw new Error(`묶음이 없습니다: ${id}`);
  if (m.status === 'inserted') throw new Error('TO-BE에 삽입한 묶음입니다 — 되돌린 뒤 API ID를 바꾸세요');
  const apis = await readJsonOr(B.apis, []);
  if (!Array.isArray(apis) || !apis.length) throw new Error('API 목록(apis.json)이 없습니다');
  const want = apis.map((_, i) => String(ids?.[i] ?? '').trim());
  const dup = want.filter((v, i) => v && want.indexOf(v) !== i);
  if (dup.length) throw new Error(`같은 API ID가 두 번 있습니다: ${[...new Set(dup)].join(', ')}`);
  const results = [];
  for (const [i, a] of apis.entries()) {
    if (want[i]) a.apiId = want[i]; else delete a.apiId;
    const p = a?.controller ? inside(B.files, a.controller) : null;
    const src = p ? await fs.readFile(p, 'utf8').catch(() => null) : null;
    if (src == null) { results.push({ index: i, how: 'no-controller' }); continue; }
    const r = setOperationId(src, a.handler, want[i]);
    if (r.changed) await fs.writeFile(p, r.src);
    results.push({ index: i, how: r.how });
  }
  await writeJson(B.apis, apis);
  // 바뀐 Controller 해시를 manifest 에 반영 (삽입 충돌 검사·되돌리기 기준)
  for (const f of m.files || []) f.hash = hashText(await fs.readFile(path.join(B.files, f.rel), 'utf8').catch(() => ''));
  await writeJson(B.manifest, m);
  return { results, bundle: await bundleDetail(asis, file, id, m.tobe) };
}

/** 삽입 뒤 검증 명령 (TO-BE에서, 10분 제한). 출력은 끝 60줄 */
function runShortCommand(cmd, cwd) {
  return new Promise(resolve => {
    const t0 = Date.now(), env = buildEnv();
    let out = '', p;
    try { p = spawnResolved(shellCommand(cmd, env), { cwd, env, detached: true }); }
    catch (e) { return resolve({ cmd, code: -1, ms: 0, tail: e.message }); }
    const add = d => { out += d; if (out.length > 400000) out = out.slice(-200000); };
    p.stdout.on('data', add); p.stderr.on('data', add);
    const timer = setTimeout(() => { add('\n(10분 초과 — 종료)'); killTree(p); }, 10 * 60000);
    let done = false;
    const finish = code => { if (done) return; done = true; clearTimeout(timer); resolve({ cmd, code, ms: Date.now() - t0, tail: out.split(/\r?\n/).slice(-60).join('\n') }); };
    p.on('error', e => { add(e.message); finish(-1); });
    p.on('close', code => finish(code ?? -1));
    p.stdin?.end();
  });
}

/** TO-BE에 삽입: 충돌이 있으면(force 가 아니면) 멈춘다. 덮어쓸 원본은 backup/ 에, BE 인계 문서는 TO-BE/.harness/screens/<JSP>/handoff.md 로 */
async function insertBundle(asis, file, id, tobe, { force = false, verify = '' } = {}) {
  if (!tobe) throw new Error('삽입할 TO-BE 경로를 입력하세요');
  const target = path.resolve(tobe);
  if (!(await fs.stat(target).catch(() => null))?.isDirectory()) throw new Error(`TO-BE 폴더가 없습니다: ${target}`);
  if (target === path.resolve(asis)) throw new Error('TO-BE는 AS-IS와 달라야 합니다');
  if ([...jobs.values()].some(j => j.status === 'running' && j.config.tobe === target)) throw new Error('이 TO-BE에서 실행 중인 작업이 끝난 뒤 삽입하세요');
  const B = bundlePaths(asis, file, id);
  const m = await readJsonOr(B.manifest, null);
  if (!m) throw new Error(`묶음이 없습니다: ${id}`);
  if (m.status !== 'ready') throw new Error(m.status === 'inserted' ? '이미 삽입한 묶음입니다' : `삽입할 수 없는 묶음입니다 (${m.status})`);
  const d = await bundleDetail(asis, file, id, target);
  if (d.conflicts.length && !force) return { ok: false, conflicts: d.conflicts };
  const items = d.files.map(f => ({ rel: f.rel, src: path.join(B.files, f.rel) }));
  if (await exists(B.handoff)) items.push({ rel: screenDocRel(file, 'handoff.md'), src: B.handoff });
  await fs.rm(B.backup, { recursive: true, force: true });
  const done = [];
  for (const it of items) {
    const dst = inside(target, it.rel);
    const cur = await fs.readFile(dst).catch(() => null);
    if (cur) { const bk = inside(B.backup, it.rel); await fs.mkdir(path.dirname(bk), { recursive: true }); await fs.writeFile(bk, cur); }
    const content = await fs.readFile(it.src);
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.writeFile(dst, content);
    done.push({ rel: it.rel, existed: !!cur, hash: hashText(content.toString('utf8')) });
  }
  // 같은 JSP의 예전 삽입 묶음은 되돌리기 대상에서 뺀다 (그 백업은 이번 삽입 전 상태가 아니므로)
  for (const o of await listBundles(asis, file)) if (o.id !== id && o.status === 'inserted') { o.status = 'replaced'; await writeJson(bundlePaths(asis, file, o.id).manifest, o); }
  Object.assign(m, { status: 'inserted', inserted: { at: Date.now(), tobe: target, force: !!force, items: done } });
  delete m.undone;
  await writeJson(B.manifest, m);
  await updateCodeLog(target, log => { const e = (log[posix(file)] ||= {}); e.confirmed = Date.now(); e.inserted = { bundle: id, at: Date.now() }; });
  // 묶음이 남긴 아카이브 TO-BE 대응을 이 TO-BE 기록에 합친다 (다음 화면이 재사용하도록)
  const ao = await readJsonOut(path.join(B.dir, 'archive-out.json'));
  const archive = Array.isArray(ao.data) && ao.data.length ? await loadArchive(path.resolve(asis)).catch(() => null) : null;
  if (archive) {
    const ok = ao.data.map(e => ({ key: String(e?.key || ''), tobe: String(e?.tobe || '').trim().slice(0, 500), where: String(e?.where || '').slice(0, 300) })).filter(e => e.key && e.tobe && hasItem(archive, e.key));
    if (ok.length) await updateTobeMap(target, m2 => { for (const e of ok) if (m2[e.key]?.tobe !== e.tobe) m2[e.key] = { tobe: e.tobe, where: e.where, file: posix(file), phase: 'be', bundle: id, at: Date.now() }; });
  }
  const v = String(verify || '').trim() ? await runShortCommand(String(verify).trim(), target) : null;
  return { ok: true, inserted: done.length, added: done.filter(x => !x.existed).length, replaced: done.filter(x => x.existed).length, verify: v };
}

/** 되돌리기: 삽입 뒤 사람이 고친 파일은 건드리지 않고 알려 준다 */
async function undoBundle(asis, file, id) {
  const B = bundlePaths(asis, file, id);
  const m = await readJsonOr(B.manifest, null);
  if (m?.status !== 'inserted' || !m.inserted) throw new Error('삽입한 묶음만 되돌릴 수 있습니다');
  const target = m.inserted.tobe, skipped = [];
  let restored = 0, removed = 0;
  for (const it of m.inserted.items) {
    const dst = inside(target, it.rel);
    const cur = await fs.readFile(dst, 'utf8').catch(() => null);
    if (cur != null && hashText(cur) !== it.hash) { skipped.push(it.rel); continue; }
    if (it.existed) { await fs.writeFile(dst, await fs.readFile(inside(B.backup, it.rel))); restored++; }
    else { await fs.rm(dst, { force: true }); removed++; }
  }
  Object.assign(m, { status: 'ready', undone: { at: Date.now(), tobe: target, skipped } });
  delete m.inserted;
  await writeJson(B.manifest, m);
  await updateCodeLog(target, log => { const e = log[posix(file)]; if (e) { delete e.confirmed; delete e.inserted; } });
  return { restored, removed, skipped };
}

/** 화면용: 파일 → { be, confirmed, fe, legacy } (시각만) */
const codeStatus = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, {
  ...(v.be && { be: v.be.at }), ...(v.be?.bundle && { bundle: v.be.bundle }), ...(v.inserted && { inserted: v.inserted.bundle }), ...(v.confirmed && { confirmed: v.confirmed }), ...(v.fe && { fe: v.fe.at }), ...(v.legacy && { legacy: v.legacy.at }),
}]));

/** 파일별 분석 상태(콘솔 .profiles/<AS-IS별>) + 코드 작성 단계(TO-BE/.harness, TO-BE가 없으면 빈 값) */
async function learnStatus(tobe, asis) {
  const rounds = await listRounds(asis);
  const files = {};
  for (const r of [...rounds].reverse()) for (const n of r.notes || []) if (n.ok) files[posix(n.file)] = { round: r.id, n: r.n };
  const code = tobe ? codeStatus(await readCodeLog(tobe)) : {};
  return {
    rounds: rounds.length,
    pending: rounds.filter(r => r.status === 'pending').map(r => r.id),
    running: rounds.filter(r => r.status === 'running').map(r => r.id),
    files, learned: Object.keys(files).length,
    // 이관됨 = FE까지 끝남(또는 단계를 나누기 전에 한 번에 이관). 단계별은 code
    migrated: Object.fromEntries(Object.entries(code).filter(([, v]) => v.fe || v.legacy).map(([k, v]) => [k, v.fe ?? v.legacy])),
    code,
    asisMismatch: rounds.some(r => asis && r.asis && path.resolve(r.asis) !== path.resolve(asis)),
    dir: asis ? posix(path.relative(DIR, analysisPaths(asis).root)) : '', // 분석 결과 폴더 (콘솔 기준)
  };
}

/** 퍼블리싱 화면 후보: BE 인계 문서 "## 4." → 분석 노트 "## 6." 의 퍼블리싱 줄에서 첫 백틱 경로. 실행 팝업이 빈칸을 미리 채우는 데 쓴다 */
const firstTick = text => {
  for (const m of String(text || '').matchAll(/`([^`\n]+)`/g)) {
    const v = m[1].trim().replace(/^TO-BE:\s*/i, '').replace(/^\/+/, '');
    if (v && !/^없음/.test(v) && /[\/.]/.test(v)) return v;
  }
  return '';
};
const section = (text, no) => String(text || '').match(new RegExp(`^##\\s*${no}\\.[^\\n]*\\n([\\s\\S]*?)(?=^##\\s*\\d+\\.|(?![\\s\\S]))`, 'm'))?.[1] ?? '';
async function screenHints(asis, tobe, files) {
  const noteRounds = latestNoteRounds(await listRounds(asis));
  const out = {};
  for (const f of files.slice(0, 2000).map(x => posix(String(x)))) {
    const handoff = tobe ? await fs.readFile(handoffPath(tobe, f), 'utf8').catch(() => '') : '';
    let hint = firstTick(section(handoff, 4)), from = 'handoff';
    if (!hint && noteRounds[f]) {
      const note = await fs.readFile(notePathOf(asis, f, noteRounds[f]), 'utf8').catch(() => '');
      hint = firstTick(section(note, 6).split(/\r?\n/).filter(l => l.includes('퍼블리싱')).join('\n')); from = 'note';
    }
    if (hint) out[f] = { path: hint, from };
  }
  return out;
}

async function roundDetail(asis, id) {
  const r = await readRound(asis, id);
  const F = roundFiles(asis, id);
  const P = profilePaths(asis);
  const read = p => fs.readFile(p, 'utf8').catch(() => null);
  const [summary, proposed, current, base] = await Promise.all([read(F.summary), read(F.proposed), read(P.profile), read(F.base)]);
  const a = path.resolve(asis);
  const rel = p => posix(path.relative(analysisPaths(a).root, p));
  return {
    round: r,
    docs: {
      summary: summary != null ? rel(F.summary) : null, proposed: proposed != null ? rel(F.proposed) : null, base: base != null ? rel(F.base) : null,
      notes: (r.notes || []).map(n => ({ ...n, rel: rel(notePathOf(a, n.file, id)) })),
    },
    proposedText: proposed, currentProfile: current, baseText: base, profileRel: P.rel,
    validation: {
      proposed: proposed != null ? await validateProfile(proposed, a) : null,
      summary: summary != null ? await validateSummary(summary, a) : null,
    },
    recommend: await recommendFrom(summary, a),
    profileChanged: current != null && r.base?.hash != null && sha(current) !== r.base.hash,
  };
}

/** 승인: 현재 프로필 → profile-history/r<이전>.md, 개정안 → asis-profile.md */
async function approveRound(asis, id, text) {
  const r = await readRound(asis, id);
  if (r.status !== 'pending') throw new Error(`승인 대기 라운드만 승인할 수 있습니다 (지금: ${r.status})`);
  const F = roundFiles(asis, id);
  // 고쳐서 승인: 고친 본문을 먼저 검증하고, 통과했을 때만 개정안 파일에 쓴다 (실패해도 원래 개정안은 그대로)
  const proposed = text != null ? String(text) : await fs.readFile(F.proposed, 'utf8').catch(() => null);
  if (proposed == null) throw new Error('개정안 파일이 없습니다');
  const a = path.resolve(asis);
  const v = await validateProfile(proposed, a);
  if (!v.ok) throw new Error(`개정안 검증 실패 — ${v.errors.join(' / ')}`);
  if (text != null) await fs.writeFile(F.proposed, proposed);
  const P = profilePaths(a);
  await fs.mkdir(P.dir, { recursive: true });
  const meta = JSON.parse(await fs.readFile(P.meta, 'utf8').catch(() => 'null')) || {};
  let historyPath = null;
  if (await exists(P.profile)) {
    const hist = path.join(P.dir, 'profile-history');
    await fs.mkdir(hist, { recursive: true });
    const prevNo = Number.isInteger(meta.round) ? meta.round : 0;
    historyPath = path.join(hist, `r${prevNo}.md`);
    if (await exists(historyPath)) historyPath = path.join(hist, `r${prevNo}-${Date.now()}.md`);
    await fs.rename(P.profile, historyPath);
  }
  await fs.writeFile(P.profile, proposed);
  await fs.writeFile(P.meta, JSON.stringify({ ...meta, asis: a, round: r.n, approvedAt: Date.now(), source: `학습 ${r.id} 승인`, validation: v }, null, 2));
  const descApplied = await applyArchiveDesc(a, r).catch(() => 0);
  Object.assign(r, { status: 'approved', approvedAt: Date.now(), edited: text != null, historyPath: historyPath && posix(path.relative(P.dir, historyPath)), ...(descApplied && { archiveDescApplied: descApplied }) });
  await writeRound(a, r);
  return r;
}

/* ---------- 작업(job) ---------- */
const taskMeta = t => ({ id: t.id, file: t.file, ...(t.role && { role: t.role }), status: t.status, startedAt: t.startedAt, endedAt: t.endedAt, exitCode: t.exitCode, verifyCode: t.verifyCode, lines: t.log.length });
const jobMeta = j => ({ id: j.id, createdAt: j.createdAt, status: j.status, config: j.config, tasks: j.tasks.map(taskMeta) });

function emit(job, ev) {
  const set = listeners.get(job.id); if (!set) return;
  const data = `data: ${JSON.stringify(ev)}\n\n`;
  for (const res of set) res.write(data);
}
const emitTask = (job, t) => emit(job, { type: 'task', task: taskMeta(t) });
const emitJob = job => emit(job, { type: 'job', status: job.status });
async function saveJob(job) {
  try { await fs.mkdir(path.join(RUNS, job.id), { recursive: true }); await fs.writeFile(path.join(RUNS, job.id, 'job.json'), JSON.stringify(jobMeta(job), null, 2)); } catch {}
}
function logLine(job, t, s, l) {
  const entry = { s, l, ts: Date.now() };
  if (t.log.length < MAX_LOG_LINES) t.log.push(entry);
  else if (t.log.length === MAX_LOG_LINES) t.log.push({ s: 'sys', l: `… 화면 로그 ${MAX_LOG_LINES}줄 초과, 이후는 파일에만 기록`, ts: Date.now() });
  t.ws?.write(`[${s}] ${l}\n`);
  emit(job, { type: 'log', tid: t.id, s, l });
}
/** 하네스 실행 위치: 분석(전체 구조·JSP)은 콘솔의 AS-IS별 폴더(프로필·노트를 쓰는 곳), 코드 작성은 설정(TO-BE 또는 AS-IS) */
const runCwd = c => c.kind === 'analyze' ? profilePaths(c.asis).dir : c.kind === 'learn' ? analysisPaths(c.asis).root : c.cwd === 'asis' ? c.asis : c.tobe;

/** run: platform.mjs 의 resolveCommand / shellCommand 결과 */
function runProc(job, t, run, cwd, input, timeoutMin) {
  return new Promise(resolve => {
    let p;
    try { p = spawnResolved(run, { cwd, env: job.env, detached: true }); }
    catch (e) { logLine(job, t, 'err', e.message); return resolve(-1); }
    t.proc = p;
    const out = lineSplitter(l => logLine(job, t, 'out', l)), err = lineSplitter(l => logLine(job, t, 'err', l));
    p.stdout.on('data', out.push); p.stderr.on('data', err.push);
    const timer = timeoutMin > 0 ? setTimeout(() => { logLine(job, t, 'sys', `제한 시간 ${timeoutMin}분 초과 — 종료`); t.timedOut = true; killTree(p); }, timeoutMin * 60000) : null;
    let done = false;
    const finish = code => { if (done) return; done = true; clearTimeout(timer); out.flush(); err.flush(); t.proc = null; resolve(code); };
    p.on('error', e => { logLine(job, t, 'err', e.code === 'ENOENT' ? `명령을 찾을 수 없습니다: ${run.file}` : e.message); finish(-1); });
    p.on('close', code => finish(code ?? -1));
    p.stdin.on('error', () => {});
    p.stdin.end(input ?? undefined);
  });
}

async function runTask(job, t) {
  const c = job.config;
  Object.assign(t, { status: 'running', startedAt: Date.now(), endedAt: null, exitCode: null, verifyCode: null, log: [], stopped: false, timedOut: false });
  const logDir = path.join(RUNS, job.id); await fs.mkdir(logDir, { recursive: true });
  t.ws = fss.createWriteStream(path.join(logDir, `${t.id}.log`), { flags: 'a' });
  emitTask(job, t);

  const analyze = c.kind === 'analyze', learn = c.kind === 'learn';
  const P = profilePaths(c.asis);
  const vars = { asis: c.asis, tobe: c.tobe, file: t.file, fileAbs: path.join(c.asis, t.file), name: path.basename(t.file).replace(/\.[^.]+$/, ''), rules: [String(c.rules || '').trim(), job.rulesText || ''].filter(Boolean).join('\n\n'), context: [c.context || '', scopeNote(c.scanDirs)].filter(Boolean).join('\n\n'), profile: job.profileText || '', harness: DIR, role: learn ? t.role : c.kind,
    // 모드마다 쓰지 않는 치환자도 빈 값으로 알고 있게 (알 수 없는 치환자 경고는 진짜 오타에만)
    note: '', reference: '', screen: '', notePath: '', notes: '', proposedPath: '', summaryPath: '', profilePath: '', fingerprint: '',
    phase: c.phase || '', handoffPath: '', handoff: '', archive: '', archiveOutPath: '', archiveDescPath: '', bundleDir: '', apisPath: '' };
  const migrate = c.kind === 'migrate';
  if (migrate) logLine(job, t, 'sys', c.phase === 'fe' ? '코드 작성 FE 단계: 확인된 backend + BE 인계 문서로 frontend 작성' : '코드 작성 BE 단계: backend + BE 인계 문서 작성 (frontend는 확인 후 FE 단계에서)');
  logLine(job, t, 'sys', `LLM: ${c.llm}`);
  if (c.scanDirs?.length) logLine(job, t, 'sys', `주 대상 폴더: ${c.scanDirs.join(', ')} — 같은 이름 파일 구분 안내를 컨텍스트에 넣음`);
  if (c.ruleFiles?.length) logLine(job, t, 'sys', `규칙 파일: ${c.ruleFiles.map(r => `${r.label} (${r.files}개)`).join(', ')} · ${c.ruleChars}자${c.ruleSkipped ? ` · 건너뜀 ${c.ruleSkipped}개(크기·형식)` : ''}`);
  let prompt = c.prompt;
  if (learn && t.role === 'merge') prompt = c.mergePrompt;
  const uses = k => c.command.includes(`{{${k}}}`) || prompt.includes(`{{${k}}}`);
  const unknown = new Set();
  let snap = null, learnOut = null, codeOut = null, arch = null;
  try {
    if (analyze) {
      // 1) 코드로 지문 추출 → 2) LLM이 프로필 작성 → 3) 코드로 검증
      await fs.mkdir(P.dir, { recursive: true });
      logLine(job, t, 'sys', `지문 추출: ${c.asis}`);
      const fp = await fingerprint(c.asis, msg => logLine(job, t, 'sys', `지문: ${msg}`), { focus: c.scanDirs });
      await fs.writeFile(P.fpJson, JSON.stringify(fp.json, null, 2));
      await fs.writeFile(P.fpMd, fp.md);
      logLine(job, t, 'sys', `지문 저장: ${path.dirname(P.rel)}/fingerprint.md (${fp.md.length}자)`);
      // 이전 프로필은 .prev로 옮겨 두고, 이번 실행이 새로 쓴 파일만 검증한다
      if (await fs.rename(P.profile, P.prev).then(() => true, () => false)) logLine(job, t, 'sys', '이전 프로필 → asis-profile.prev.md');
      Object.assign(vars, { file: '.', fileAbs: c.asis, name: 'asis-profile', fingerprint: fp.md, profilePath: P.profile });
    } else {
      logLine(job, t, 'sys', !c.useProfile ? '프로필: 사용 안 함'
        : !c.profile ? '프로필: 없음 — "AS-IS 분석"을 먼저 실행하면 프레임워크에 맞춰 이관합니다'
        : `프로필: ${c.profile.rel} ${c.profile.chars}자 포함${c.profile.ok === false ? ' ⚠ 검증 실패 상태' : ''}${c.profile.asisMatches ? '' : ' ⚠ 다른 AS-IS 경로로 분석한 프로필'}`);
      // 템플릿이 {{profile}}을 직접 쓰지 않으면 컨텍스트에 붙여 모든 실행에 강제로 들어가게 한다
      if (vars.profile && !uses('profile')) vars.context = [vars.context.trim(), `# AS-IS 프레임워크 프로필 (하네스 자동 포함 — 여기 적힌 호출 흐름과 의존성 찾는 법을 따른다)\n${vars.profile}`].filter(Boolean).join('\n\n');
    }
    if (learn) learnOut = await prepareLearnTask(job, t, vars);
    else if (!analyze) codeOut = await prepareMigrateTask(job, t, vars);
    if (learn && learnOut.skip) { t.exitCode = 1; throw Object.assign(new Error(learnOut.skip), { quiet: true }); }
    arch = !analyze ? await prepareArchive(job, t, vars, learnOut) : null;

    vars.prompt = fill(prompt, vars, unknown);
    // 명령·프롬프트 어디에도 {{context}}가 없으면 프롬프트 앞에 붙여서라도 전달
    if (vars.context.trim() && !uses('context')) vars.prompt = `# 프로젝트 컨텍스트\n${vars.context}\n\n${vars.prompt}`;
    // {{rules}}를 안 쓰는 템플릿이면 규칙은 프롬프트 끝에 붙인다
    if (vars.rules.trim() && !uses('rules')) vars.prompt = `${vars.prompt}\n\n# 공통 규칙\n${vars.rules}`;
    // 아카이브: 이 화면이 쓰는 공통 항목(템플릿에 {{archive}} 가 없으면 끝에), 코드 작성은 TO-BE 대응 기록 안내, 학습 종합은 설명 요청
    if (vars.archive && !uses('archive')) vars.prompt = `${vars.prompt}\n\n# 아카이브 — 이 화면이 쓰는 공통 항목\n${vars.archive}`;
    if (arch?.outPath && !uses('archiveOutPath')) vars.prompt = `${vars.prompt}\n\n${ARCHIVE_OUT_GUIDE(arch.outPath)}`;
    if (arch?.descPath && !uses('archiveDescPath')) vars.prompt = `${vars.prompt}\n\n${ARCHIVE_DESC_GUIDE(arch.descPath, arch.candidates)}`;
    // 코드 작성: 분석 노트·기준 구현·퍼블리싱 화면도 템플릿에 자리가 없으면 끝에 붙인다
    if (migrate) {
      for (const [k, title] of [['reference', '기준 구현'], ['screen', '퍼블리싱 화면'], ['note', '이 화면의 분석 노트 (분석 단계에서 만든 것)'], ['handoff', 'BE 인계 문서 (API·타입·화면 동작)']]) {
        if (vars[k]?.trim() && !uses(k)) vars.prompt = `${vars.prompt}\n\n# ${title}\n${vars[k]}`;
      }
      // BE 템플릿에 인계 문서 경로가 없으면 형식 검사에서 떨어지므로 쓸 곳을 알려 준다
      if (c.phase !== 'fe' && !uses('handoffPath')) vars.prompt = `${vars.prompt}\n\n# BE 인계 문서\n이 경로에 쓴다(섹션 ## 1. API / ## 2. 타입 / ## 3. 화면 동작 / ## 4. 퍼블리싱 화면 / ## 5. TODO·미확인): ${vars.handoffPath}`;
      // 예전 BE 템플릿(묶음 이전)이면 묶음 폴더·API 목록 안내를 붙인다
      if (c.phase !== 'fe' && !uses('bundleDir')) vars.prompt = `${vars.prompt}\n\n# BE 묶음 (중요)\nTO-BE에는 쓰지 않는다(읽기만). Controller·Service·Mapper·Mapper XML·DTO는 이 폴더에 TO-BE 루트 기준 같은 상대 경로로 쓴다. TO-BE에 이미 있는 파일에 메서드를 더할 때는 그 파일 전체에 메서드를 더한 완성본을 같은 경로로 쓴다: ${vars.bundleDir}`;
      if (c.phase !== 'fe' && !uses('apisPath')) vars.prompt = `${vars.prompt}\n\n# API 목록\n이 파일에 JSON 배열로 쓴다 — [{"method","path","summary","controller","handler","request","response","asisUrl","sql","files"}] (controller·files 는 TO-BE 상대 경로, handler 는 Controller 메서드 이름, 인계 문서 1번과 같은 순서): ${vars.apisPath}`;
    }

    // 프롬프트 크기: 길이로 막지 않고 알려만 준다. 로컬·프록시 LLM이면 컨텍스트가 모자랄 수 있다고 경고
    const sent = vars.prompt + (uses('context') ? vars.context : '');
    const tokens = estimateTokens(sent);
    logLine(job, t, 'sys', `프롬프트: ${sent.length.toLocaleString()}자 · 약 ${tokens.toLocaleString()}토큰 (컨텍스트·규칙·프로필·아카이브 포함, Claude Code 자체 시스템 프롬프트·도구 정의 제외)`);
    if (c.llmLocal && tokens > LOCAL_PROMPT_WARN) logLine(job, t, 'sys', `⚠ 로컬·프록시 LLM: 프롬프트가 약 ${tokens.toLocaleString()}토큰입니다. Claude Code 자체가 시스템 프롬프트·도구 정의로 수만 토큰을 더 쓰므로, 모델 컨텍스트가 64k 이하면 모자랄 수 있습니다 (모델 컨텍스트 길이를 늘리거나 규칙 파일을 나누세요)`);
    let argv = tokenize(c.command).map(a => fill(a, vars, unknown));
    const claudeCmd = isClaudeName(path.basename(argv[0] || ''));
    // 명령이 그냥 'claude' 로 시작하면 설정의 claude 경로로 바꾼다 (경로를 직접 적은 명령은 그대로)
    if (settings.claudePath && isClaudeName(argv[0] || '')) {
      argv[0] = settings.claudePath;
      logLine(job, t, 'sys', `claude 경로 (설정): ${settings.claudePath}`);
    }
    if (unknown.size) logLine(job, t, 'sys', `⚠ 알 수 없는 치환자: ${[...unknown].map(k => `{{${k}}}`).join(' ')} — 빈 문자열로 바꿨습니다 (명령·프롬프트 템플릿 오타 확인)`);
    if (learn) {
      const r = restrictTools(argv); argv = r.argv;
      logLine(job, t, 'sys', r.changed ? `분석 태스크: 허용 도구를 ${LEARN_TOOLS} 로 제한` : `분석 태스크: 명령에 --allowedTools 가 없어 도구 제한을 못 했습니다 — 실행 후 .harness/ 밖 변경을 검사합니다`);
      snap = await tobeSnapshot(c.asis);
    }
    if (migrate) snap = await tobeSnapshot(c.tobe);
    if (codeOut?.bundle) {
      // BE: 묶음 폴더에서 실행해 그 안에만 쓰게 한다. TO-BE는 --add-dir 로 읽기(바뀌면 실패), 빌드는 삽입 뒤
      const r = restrictTools(argv, BE_TOOLS); argv = r.argv;
      if (r.changed) logLine(job, t, 'sys', `BE 태스크: 허용 도구를 ${BE_TOOLS} 로 제한 (빌드는 TO-BE에 삽입한 뒤)`);
      if (claudeCmd && !argv.some((a, i) => /^--add-dir$/.test(argv[i - 1] || '') && path.resolve(a) === c.tobe)) argv.push('--add-dir', c.tobe);
    }
    // 분석은 콘솔의 프로필 폴더에서 실행: 하네스가 자기 작업 폴더 안에 프로필을 쓰고, AS-IS는 명령의 --add-dir 등으로 읽는다
    const cwd = codeOut?.bundle ? codeOut.bundle.dir : runCwd(c);
    let input = c.stdin ? vars.prompt : null;
    let run = resolveCommand(argv, job.env, cwd);
    if (IS_WIN) {
      // Windows 명령줄 한도(약 32,000자)를 넘으면: Claude Code 는 {{prompt}} 인자를 빼고 stdin 으로 넘긴다 (claude -p 는 프롬프트 인자가 없으면 stdin 을 읽는다)
      const { len, max } = winCmdLine(run);
      const pi = tokenize(c.command).indexOf('{{prompt}}');
      if (len > max && input == null && pi > 0 && /^claude(\.(cmd|exe|bat))?$/i.test(path.basename(argv[0]))) {
        argv.splice(pi, 1); input = vars.prompt; run = resolveCommand(argv, job.env, cwd);
        logLine(job, t, 'sys', `명령줄이 ${len}자로 Windows 한도(${max}자)를 넘어 프롬프트를 stdin 으로 넘깁니다`);
      } else if (len > max) logLine(job, t, 'sys', `⚠ 명령줄이 ${len}자로 Windows 한도(${max}자)를 넘습니다 — 하네스 실행 설정에서 stdin 을 켜고 명령에서 {{prompt}} 를 빼세요`);
    }
    logLine(job, t, 'sys', `$ ${argv.map(shownArg).join(' ')}   (위치: ${cwd}${input != null ? ', 프롬프트는 stdin' : ''})`);
    if (run.via) logLine(job, t, 'sys', `실행 파일: ${run.via} → ${run.shell ? 'cmd.exe 로 실행' : run.file + (run.args.length > argv.length - 1 ? ' ' + run.args[0] : '')}`);
    t.exitCode = await runProc(job, t, run, cwd, input, c.timeoutMin);
    if (!t.stopped && t.exitCode === 0 && analyze) t.verifyCode = await checkProfile(job, t);
    else if (!t.stopped && t.exitCode === 0 && learn) t.verifyCode = await checkLearnTask(job, t, learnOut, snap);
    if (!t.stopped && t.exitCode === 0 && migrate) {
      if (codeOut?.bundle) t.verifyCode = await checkBundle(job, t, codeOut, snap);
      else await reportCodeChanges(job, t, snap);
    }
    // 검증 명령: FE는 실행 뒤 TO-BE에서, BE는 묶음을 TO-BE에 삽입할 때
    if (!t.stopped && t.exitCode === 0 && migrate && !codeOut?.bundle && !t.verifyCode && c.verify?.trim()) {
      const cmd = fill(c.verify, vars);
      logLine(job, t, 'sys', `검증: ${cmd}`);
      t.verifyCode = await runProc(job, t, shellCommand(cmd, job.env), c.tobe, null, c.timeoutMin);
    }
  } catch (e) { logLine(job, t, 'err', e.message); t.exitCode = t.exitCode ?? -1; }
  // 분석이 새 프로필을 못 만들었으면 이전 것을 되살린다
  if (analyze && !(await fs.stat(P.profile).catch(() => null)) && await fs.rename(P.prev, P.profile).then(() => true, () => false)) logLine(job, t, 'sys', '새 프로필이 없어 이전 프로필을 되살렸습니다');

  t.status = t.stopped ? 'stopped' : t.exitCode !== 0 ? 'failed' : t.verifyCode !== null && t.verifyCode !== 0 ? 'verify-failed' : 'done';
  t.endedAt = Date.now();
  if (learn && t.role === 'file') await recordNote(job, t, learnOut);
  // 아카이브 TO-BE 대응: FE는 지금, BE 묶음은 TO-BE에 삽입할 때 합친다
  if (migrate && t.status === 'done' && arch?.outPath && !codeOut?.bundle) await recordArchiveTobe(job, t, arch);
  if (codeOut?.bundle) {
    const m = await writeBundleManifest(job, t, codeOut.bundle, t.status === 'done' ? 'ready' : t.status).catch(e => (logLine(job, t, 'err', `묶음 기록 실패: ${e.message}`), null));
    if (m && t.status === 'done') logLine(job, t, 'sys', `BE 묶음 ${m.id}: 파일 ${m.files.length}개 (새 파일 ${m.files.filter(f => f.kind === 'add').length} · TO-BE 수정 ${m.files.filter(f => f.kind === 'modify').length})`);
  }
  if (migrate && t.status === 'done') {
    await markPhase(c.tobe, t.file, job.id, c.phase, codeOut?.bundle?.id);
    logLine(job, t, 'sys', c.phase === 'fe' ? '✔ FE 완료로 기록' : '✔ BE 묶음 완료 — "묶음 확인"에서 API마다 확인하고 API ID를 넣은 뒤 TO-BE에 삽입하면 FE를 실행할 수 있습니다');
  }
  logLine(job, t, 'sys', `종료: ${t.status} (exit ${t.exitCode}${t.verifyCode !== null ? `, 검증 ${t.verifyCode}` : ''}, ${((t.endedAt - t.startedAt) / 1000).toFixed(1)}s)`);
  t.ws.end(); t.ws = null;
  emitTask(job, t); saveJob(job);
}

/** 로컬·프록시 LLM일 때 프롬프트 크기 경고 기준 (대략의 토큰) */
const LOCAL_PROMPT_WARN = 24000;

/* ---------- 아카이브 (server/archive.mjs) ---------- */
const archiveOutRel = file => `.harness/archive/out/${posix(path.normalize(file))}.json`;
const ARCHIVE_OUT_GUIDE = p => `# 아카이브 TO-BE 대응 기록
이번에 TO-BE에 만들었거나 이미 있던 것을 재사용한 것 중 위 아카이브 항목에 대응하는 것을 이 파일에 JSON 배열로 쓴다 (없으면 []): ${p}
[{"key": "api:/pm/woComplete.do", "tobe": "POST /api/pm/work-orders/{woNo}/complete — WorkOrderController.complete", "where": "backend/src/main/java/…/WorkOrderController.java"}]
- key 는 api:·sql:·rfc:·js: 뒤에 아카이브에 적힌 이름 그대로
- tobe 는 다른 화면이 재사용할 때 알아야 할 이름·시그니처, where 는 TO-BE 기준 경로`;
const ARCHIVE_DESC_GUIDE = (p, list) => `# 아카이브 설명 (선택)
아래는 이번 라운드 화면들이 쓰는 공통 항목 중 아직 설명이 없는 것이다. 노트에서 확실히 알게 된 항목만 이 파일에 JSON 객체로 쓴다: ${p}
{"api:/pm/woComplete.do": {"desc": "작업지시 완료 처리 후 설비 상태를 가동으로 되돌린다", "params": {"woNo": "작업지시 번호"}}}
- desc 는 한두 문장, params 는 의미가 분명한 요청 파라미터만 (선택)
- 모르는 항목은 빼고 추측은 쓰지 않는다. 쓸 게 없으면 {} 를 쓴다
${list.map(c => `- ${c.key}  (${c.label} · 화면 ${c.n}곳)`).join('\n')}`;

/** 작업 생성 때: 아카이브가 없으면 만들어 둔다 (정적 추출, 수 초) */
async function ensureArchive(asis) {
  return (await loadArchive(asis)) || buildArchive(asis).then(async a => { await saveArchive(asis, a); return a; });
}

/** 태스크마다: 이 화면 흐름에 걸린 항목을 {{archive}} 로. 설명·TO-BE 대응은 태스크 시작 시점 최신 (같은 작업의 앞 태스크가 남긴 것 포함) */
async function prepareArchive(job, t, vars, learnOut) {
  const c = job.config, a = job.archive;
  if (!a) return null;
  const learnMerge = c.kind === 'learn' && t.role === 'merge';
  const [desc, tobe] = await Promise.all([readDesc(c.asis), readTobeMap(c.tobe)]);
  if (learnMerge) {
    const files = (job.round?.notes || []).filter(n => n.ok).map(n => n.file);
    const candidates = descCandidates(a, files, desc);
    if (!candidates.length) { logLine(job, t, 'sys', '아카이브 설명: 이번 라운드 항목은 이미 설명이 있거나 공통 항목이 없음'); return null; }
    const descPath = path.join(roundFiles(c.asis, job.round.id).dir, 'archive-desc.json');
    await fs.rm(descPath, { force: true });
    vars.archiveDescPath = descPath;
    if (learnOut) learnOut.descPath = descPath;
    logLine(job, t, 'sys', `아카이브 설명 요청: 공통 항목 ${candidates.length}개 → rounds/${job.round.id}/archive-desc.json (승인할 때 반영)`);
    return { descPath, candidates };
  }
  const md = archiveMarkdown(a, t.file, { desc, tobe });
  vars.archive = md.text;
  if (!md.count) { logLine(job, t, 'sys', '아카이브: 이 화면이 쓰는 공통 항목을 찾지 못함'); return null; }
  logLine(job, t, 'sys', `아카이브: 이 화면이 쓰는 항목 ${md.count}개 포함 (${md.text.length}자${md.reuse ? ` · TO-BE에 이미 있는 것 ${md.reuse}개` : ''})`);
  if (c.kind !== 'migrate') return { count: md.count };
  const outPath = t.bundle ? path.join(t.bundle.dir, 'archive-out.json') : inside(c.tobe, archiveOutRel(t.file));
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.rm(outPath, { force: true });
  vars.archiveOutPath = outPath;
  return { count: md.count, outPath };
}

/** 코드 작성 태스크가 남긴 TO-BE 대응을 TO-BE/.harness/archive-tobe.json 에 합친다. 형식이 틀려도 태스크는 실패로 보지 않는다 */
async function recordArchiveTobe(job, t, arch) {
  const c = job.config;
  const r = await readJsonOut(arch.outPath);
  if (r.missing) { logLine(job, t, 'sys', `⚠ 아카이브 TO-BE 대응 기록이 없습니다: ${archiveOutRel(t.file)}`); return; }
  if (r.error || !Array.isArray(r.data)) { logLine(job, t, 'sys', `⚠ 아카이브 TO-BE 대응 기록을 읽지 못했습니다 (${r.error || '배열이 아님'})`); return; }
  const ok = [], unknown = [];
  for (const e of r.data) {
    const key = String(e?.key || ''), tobe = String(e?.tobe || '').trim();
    if (!key || !tobe) continue;
    (hasItem(job.archive, key) ? ok : unknown).push({ key, tobe: tobe.slice(0, 500), where: String(e.where || '').slice(0, 300) });
  }
  // 같은 대응을 다시 적었으면(재사용) 처음 만든 화면 기록을 남긴다
  if (ok.length) await updateTobeMap(c.tobe, m => { for (const e of ok) if (m[e.key]?.tobe !== e.tobe) m[e.key] = { tobe: e.tobe, where: e.where, file: t.file, phase: c.phase, jobId: job.id, at: Date.now() }; });
  logLine(job, t, 'sys', `아카이브 TO-BE 대응 ${ok.length}개 기록${ok.length ? ': ' + ok.map(e => e.key).slice(0, 6).join(', ') + (ok.length > 6 ? ' …' : '') : ''}${unknown.length ? ` · 아카이브에 없는 키 ${unknown.length}개 무시 (${unknown.slice(0, 3).map(e => e.key).join(', ')})` : ''}`);
}

/** 학습 종합이 쓴 설명 제안 검사. 승인할 때 반영한다 */
async function checkArchiveDesc(job, t, file) {
  const r = await readJsonOut(file);
  if (r.missing) { logLine(job, t, 'sys', '아카이브 설명 제안: 없음'); return { count: 0 }; }
  if (r.error || !r.data || typeof r.data !== 'object' || Array.isArray(r.data)) { logLine(job, t, 'sys', `⚠ 아카이브 설명 제안을 읽지 못했습니다 (${r.error || '객체가 아님'})`); return { count: 0, error: r.error || '객체가 아님' }; }
  const keys = Object.keys(r.data).filter(k => hasItem(job.archive, k) && String(r.data[k]?.desc || '').trim());
  logLine(job, t, 'sys', `아카이브 설명 제안 ${keys.length}개 — 라운드를 승인하면 아카이브에 반영됩니다`);
  return { count: keys.length };
}

/** 승인: 라운드의 설명 제안 → 콘솔 archive-desc.json (사람이 고친 설명은 덮지 않음) */
async function applyArchiveDesc(asis, r) {
  const r2 = await readJsonOut(path.join(roundFiles(asis, r.id).dir, 'archive-desc.json'));
  if (!r2.data || typeof r2.data !== 'object' || Array.isArray(r2.data)) return 0;
  const a = await loadArchive(asis);
  if (!a) return 0;
  return updateDesc(asis, d => {
    let n = 0;
    for (const [key, v] of Object.entries(r2.data)) {
      const desc = String(v?.desc || '').trim();
      if (!desc || !hasItem(a, key) || d[key]?.by === 'user') continue;
      const params = v?.params && typeof v.params === 'object' ? Object.fromEntries(Object.entries(v.params).map(([k, x]) => [k, String(x).slice(0, 200)])) : undefined;
      d[key] = { desc: desc.slice(0, 600), ...(params && { params }), by: 'llm', round: r.id, at: Date.now() };
      n++;
    }
    return n;
  });
}

/** 화면용: 정적 아카이브 + 설명 + TO-BE 대응 */
async function archiveView(asis, tobe) {
  const a = path.resolve(asis);
  const [archive, desc, tobeMap] = await Promise.all([loadArchive(a), readDesc(a), readTobeMap(tobe ? path.resolve(tobe) : '')]);
  return { exists: !!archive, archive, desc, tobe: tobeMap };
}

/** 코드 작성: {{note}} {{reference}} {{screen}} */
async function prepareMigrateTask(job, t, vars) {
  const c = job.config;
  job.noteRounds ||= latestNoteRounds(await listRounds(c.asis));
  const noteRound = job.noteRounds[posix(t.file)];
  vars.note = noteRound ? await fs.readFile(notePathOf(c.asis, t.file, noteRound), 'utf8').catch(() => '') : '';
  vars.reference = String(c.reference || '').trim();
  vars.screen = screenLines(c.screenMap, t.file);
  logLine(job, t, 'sys', vars.note ? `분석 노트 포함: ${path.relative(DIR, notePathOf(c.asis, t.file, noteRound))} (${vars.note.length}자)` : '분석 노트: 없음 — 프로필만으로 이관합니다');
  if (vars.reference) logLine(job, t, 'sys', `기준 구현: ${vars.reference.split(/\r?\n/).filter(Boolean).length}줄`);
  logLine(job, t, 'sys', vars.screen ? `화면 매핑: ${vars.screen.replace(/\n/g, ' / ')}` : '화면 매핑: 없음 — 규칙대로 퍼블리싱 화면을 찾습니다');
  t.bundle = null;
  if (c.phase === 'fe') {
    // FE: TO-BE에 삽입된 인계 문서 (삽입할 때 묶음에서 복사된 것)
    const hp = handoffPath(c.tobe, t.file), shown = screenDocRel(t.file, 'handoff.md');
    vars.handoffPath = hp;
    vars.handoff = await fs.readFile(hp, 'utf8').catch(() => '');
    if (!vars.handoff.trim()) throw new Error(`BE 인계 문서가 없습니다: ${shown} — BE 묶음을 TO-BE에 삽입하세요`);
    logLine(job, t, 'sys', `BE 인계 문서 포함: ${shown} (${vars.handoff.length}자)`);
    return { handoffPath: hp, shown };
  }
  // BE: 새 묶음 폴더. TO-BE는 읽기만
  const B = await newBundle(c.asis, t.file);
  t.bundle = B;
  Object.assign(vars, { bundleDir: B.files, handoffPath: B.handoff, apisPath: B.apis });
  logLine(job, t, 'sys', `BE 묶음 ${B.id}: ${path.relative(DIR, B.dir)} — TO-BE(${c.tobe})는 읽기만 합니다`);
  return { bundle: B, handoffPath: B.handoff, apisPath: B.apis, shown: `${B.id}/handoff.md` };
}

/** BE 묶음 검사: TO-BE 안 바뀜 · 묶음에 파일 있음 · 인계 문서 · API 목록. 0이면 통과 */
async function checkBundle(job, t, out, snap) {
  const c = job.config, B = out.bundle;
  let bad = false;
  if (snap) {
    const changed = snapshotDiff(snap, await tobeSnapshot(c.tobe));
    if (changed.length) { bad = true; logLine(job, t, 'err', `✗ BE 태스크가 TO-BE 파일을 바꿨습니다 (${changed.length}개): ${changed.slice(0, 8).join(', ')}${changed.length > 8 ? ' …' : ''} — BE는 묶음 폴더에만 써야 합니다`); }
  }
  const files = await listFilesRel(B.files);
  if (!files.length) { bad = true; logLine(job, t, 'err', `✗ 묶음에 코드 파일이 없습니다: ${path.relative(DIR, B.files)}`); }
  else logLine(job, t, 'sys', `묶음 파일 ${files.length}개: ${files.slice(0, 10).join(', ')}${files.length > 10 ? ' …' : ''}`);
  if (await checkHandoff(job, t, out)) bad = true;
  // API 목록
  const r = await readJsonOut(B.apis);
  if (r.missing || r.error || !Array.isArray(r.data) || !r.data.length) {
    bad = true; logLine(job, t, 'err', `✗ API 목록이 없거나 형식이 틀렸습니다 (${r.missing ? '파일 없음' : r.error || '비어 있거나 배열이 아님'}): ${B.id}/apis.json`);
  } else {
    let ok = 0;
    for (const [i, a] of r.data.entries()) {
      const miss = ['method', 'path', 'controller', 'handler'].filter(k => !String(a?.[k] ?? '').trim());
      if (miss.length) { bad = true; logLine(job, t, 'err', `✗ API ${i + 1}: ${miss.join('·')} 없음`); continue; }
      const src = await controllerSource(B, c.tobe, a.controller);
      if (src == null) { bad = true; logLine(job, t, 'err', `✗ API ${i + 1} ${a.method} ${a.path}: Controller 파일이 묶음·TO-BE 어디에도 없습니다: ${a.controller}`); continue; }
      if (!extractMethod(src, a.handler)) logLine(job, t, 'sys', `⚠ API ${i + 1} ${a.method} ${a.path}: ${a.controller} 에서 메서드 ${a.handler} 를 찾지 못했습니다 (API ID를 넣을 수 없음)`);
      ok++;
    }
    logLine(job, t, 'sys', `API 목록: ${r.data.length}개 (형식 통과 ${ok}개)`);
  }
  if (!bad) logLine(job, t, 'sys', `✔ BE 묶음 통과: ${B.id}`);
  return bad ? 1 : 0;
}

/** BE 단계: 인계 문서가 이번 실행에서 쓰였고 형식·근거 경로가 맞는지. 0이면 통과 */
async function checkHandoff(job, t, out) {
  const c = job.config;
  const st = await fs.stat(out.handoffPath).catch(() => null);
  if (!st) { logLine(job, t, 'err', `✗ BE 인계 문서가 만들어지지 않았습니다: ${out.shown}`); return 1; }
  const v = await validateHandoff(await fs.readFile(out.handoffPath, 'utf8'), c.asis, out.bundle ? [c.tobe, out.bundle.files] : c.tobe);
  logLine(job, t, 'sys', `인계 문서 검증: ${v.chars}자 · 근거 경로 ${v.found}/${v.cited}개 확인 (TO-BE ${v.tobeFound ?? 0}개)`);
  v.errors.forEach(e => logLine(job, t, 'err', `✗ ${e}`));
  v.warnings.forEach(w => logLine(job, t, 'sys', `⚠ ${w}`));
  if (v.ok) logLine(job, t, 'sys', `✔ 인계 문서 통과: ${out.shown}`);
  return v.ok ? 0 : 1;
}

/** 코드 작성: 바뀐 TO-BE 파일 목록. 이번 단계가 아닌 쪽(BE→frontend/, FE→backend/)을 건드렸으면 경고 */
async function reportCodeChanges(job, t, snap) {
  if (!snap) return;
  const c = job.config;
  const changed = snapshotDiff(snap, await tobeSnapshot(c.tobe));
  const busy = (c.concurrency || 1) > 1 ? ' (동시 실행 중이면 다른 태스크가 바꾼 것도 섞입니다)' : '';
  logLine(job, t, 'sys', `바뀐 TO-BE 파일 ${changed.length}개${changed.length ? ': ' + changed.slice(0, 12).join(', ') + (changed.length > 12 ? ' …' : '') : ''}${busy}`);
  const other = c.phase === 'fe' ? 'backend/' : 'frontend/';
  const wrong = changed.filter(f => f.startsWith(other));
  if (wrong.length) logLine(job, t, 'sys', `⚠ ${c.phase === 'fe' ? 'FE' : 'BE'} 단계가 ${other} 파일을 바꿨습니다 (${wrong.length}개): ${wrong.slice(0, 8).join(', ')} — 확인하세요`);
}

/** 학습: 파일 태스크는 노트 경로, 종합 태스크는 성공한 노트 목록·개정안·요약 경로 */
async function prepareLearnTask(job, t, vars) {
  const c = job.config, r = job.round, F = roundFiles(c.asis, r.id);
  Object.assign(vars, { notePath: '', notes: '', proposedPath: '', summaryPath: '', profilePath: '' });
  logLine(job, t, 'sys', `JSP 분석 ${r.id} · ${t.role === 'merge' ? '종합' : 'JSP별 분석'}`);
  if (t.role === 'file') {
    const notePath = notePathOf(c.asis, t.file, r.id);
    await fs.mkdir(path.dirname(notePath), { recursive: true });
    await fs.rm(notePath, { force: true }); // 재시도면 이전 결과를 지우고 이번에 쓴 것만 검사
    vars.notePath = notePath;
    return { notePath };
  }
  const ok = (r.notes || []).filter(n => n.ok);
  if (!ok.length) return { skip: '이번 라운드에 성공한 노트가 없어 종합을 건너뜁니다' };
  vars.notes = ok.map(n => `- ${notePathOf(c.asis, n.file, r.id)}  (대상: ${n.file})`).join('\n');
  vars.proposedPath = F.proposed; vars.summaryPath = F.summary;
  vars.profilePath = await exists(F.base) ? F.base : '(없음 — 처음부터 쓴다)';
  await fs.rm(F.proposed, { force: true }); await fs.rm(F.summary, { force: true });
  logLine(job, t, 'sys', `종합 대상 노트 ${ok.length}개 · 기준 프로필: ${await exists(F.base) ? `rounds/${r.id}/profile.base.md` : '없음'}`);
  return { proposed: F.proposed, summary: F.summary };
}

/** 학습 태스크 결과 검사: 결과 파일·형식 + .harness/ 밖 변경 없음. 0이면 통과 */
async function checkLearnTask(job, t, out, snap) {
  const c = job.config;
  let bad = false;
  if (snap) {
    const changed = snapshotDiff(snap, await tobeSnapshot(c.asis));
    if (changed.length) { bad = true; logLine(job, t, 'err', `✗ 분석 태스크가 AS-IS 파일을 바꿨습니다 (${changed.length}개): ${changed.slice(0, 8).join(', ')}${changed.length > 8 ? ' …' : ''}`); }
  }
  const check = async (file, label, validate) => {
    const text = await fs.readFile(file, 'utf8').catch(() => null);
    if (text == null) { logLine(job, t, 'err', `✗ ${label} 파일이 만들어지지 않았습니다: ${file}`); return { ok: false, errors: ['파일 없음'], warnings: [], cited: 0, found: 0, chars: 0 }; }
    const v = await validate(text, c.asis);
    logLine(job, t, 'sys', `${label} 검증: ${v.chars}자 · 근거 경로 ${v.found}/${v.cited}개 확인`);
    v.errors.forEach(e => logLine(job, t, 'err', `✗ ${e}`));
    v.warnings.forEach(w => logLine(job, t, 'sys', `⚠ ${w}`));
    return v;
  };
  if (t.role === 'file') {
    out.validation = await check(out.notePath, '노트', validateNote);
    if (out.validation.ok && !bad) logLine(job, t, 'sys', `✔ 노트 통과`);
    return out.validation.ok && !bad ? 0 : 1;
  }
  const r = job.round;
  const vp = await check(out.proposed, '프로필 개정안', validateProfile);
  const vs = await check(out.summary, '라운드 요약', validateSummary);
  r.merge = { ok: vp.ok && vs.ok && !bad, proposed: vp, summary: vs, at: Date.now(), outside: bad };
  if (out.descPath) r.archiveDesc = await checkArchiveDesc(job, t, out.descPath);
  if (r.merge.ok) logLine(job, t, 'sys', `✔ 종합 통과 — 분석 탭의 "분석 기록"에서 ${r.id}를 확인하고 승인하세요`);
  return r.merge.ok ? 0 : 1;
}

/** 파일 태스크가 끝나면 라운드 기록에 노트 결과를 남긴다. 노트는 이미 screens/<JSP>/note-rN.md 에 있다(사본을 만들지 않음) */
async function recordNote(job, t, out) {
  const c = job.config, r = job.round;
  const n = r.notes.find(x => x.file === t.file) || (r.notes.push({ file: t.file }), r.notes.at(-1));
  Object.assign(n, { ok: t.status === 'done', status: t.status, validation: out?.validation ?? null, at: Date.now() });
  if (n.ok) logLine(job, t, 'sys', `분석 노트 저장: ${path.relative(DIR, notePathOf(c.asis, t.file, r.id))} (코드 작성 때 {{note}}로 들어갑니다)`);
  await writeRound(c.asis, r);
}

/** 분석 결과 프로필을 코드로 검사: 형식·분량·근거 경로. 통과 못 하면 '검증 실패' */
async function checkProfile(job, t) {
  const c = job.config, P = profilePaths(c.asis);
  const text = await fs.readFile(P.profile, 'utf8').catch(() => null);
  if (text == null) { logLine(job, t, 'err', `프로필 파일이 만들어지지 않았습니다: ${P.profile}`); return 1; }
  const v = await validateProfile(text, c.asis);
  logLine(job, t, 'sys', `프로필 검증: ${v.chars}자 · 근거 경로 ${v.found}/${v.cited}개 확인`);
  v.errors.forEach(e => logLine(job, t, 'err', `✗ ${e}`));
  v.warnings.forEach(w => logLine(job, t, 'sys', `⚠ ${w}`));
  if (v.ok) logLine(job, t, 'sys', `✔ 프로필 통과 — 이후 이관 실행마다 자동으로 포함됩니다 (${P.rel})`);
  await fs.writeFile(P.meta, JSON.stringify({ asis: c.asis, createdAt: Date.now(), jobId: job.id, llm: c.llm, validation: v }, null, 2));
  return v.ok ? 0 : 1;
}

async function runJob(job) {
  if (job.status === 'running') return;
  job.status = 'running'; job.stopping = false; emitJob(job);
  if (job.round) { job.round.status = 'running'; job.round.jobId = job.id; await writeRound(job.config.asis, job.round); }
  // 학습: 파일별 태스크를 먼저 모두 돌리고, 종합 태스크는 마지막에 하나만
  const queue = job.tasks.filter(t => t.status === 'queued' && t.role !== 'merge');
  let i = 0;
  const worker = async () => { while (!job.stopping && i < queue.length) await runTask(job, queue[i++]); };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, job.config.concurrency || 1)) }, worker));
  const merge = job.tasks.find(t => t.role === 'merge' && t.status === 'queued');
  if (merge && !job.stopping) await runTask(job, merge);
  for (const t of job.tasks) if (t.status === 'queued' && job.stopping) { t.status = 'stopped'; emitTask(job, t); }
  if (job.round) await finishRound(job);
  job.status = job.stopping ? 'stopped' : 'done';
  emitJob(job); saveJob(job);
}

/** 라운드 상태: 종합 통과 → 승인 대기, 노트는 있는데 종합 실패 → 종합 실패(종합만 다시 실행 가능), 노트 없음 → 실패 */
async function finishRound(job) {
  const r = job.round, merge = job.tasks.find(t => t.role === 'merge');
  r.status = merge?.status === 'done' ? 'pending' : r.notes.some(n => n.ok) ? 'merge-failed' : 'failed';
  r.endedAt = Date.now();
  await writeRound(job.config.asis, r);
}

async function createJob(body) {
  const kind = ['analyze', 'learn'].includes(body.kind) ? body.kind : 'migrate';
  const c = {
    asis: path.resolve(String(body.asis || '')), tobe: body.tobe ? path.resolve(String(body.tobe)) : '',
    command: String(body.command || ''), stdin: !!body.stdin, cwd: body.cwd === 'asis' ? 'asis' : 'tobe',
    prompt: String(body.prompt || ''), rules: String(body.rules || ''), context: String(body.context || ''), verify: String(body.verify || ''), llm: '',
    concurrency: Number(body.concurrency) || 1, timeoutMin: Number(body.timeoutMin) || 0,
    kind, useProfile: body.useProfile !== false, profile: null,
    reference: String(body.reference || ''), screenMap: String(body.screenMap || ''),
    scanDirs: [],
    // 코드 작성 단계: be(backend + 인계 문서) → 사람 확인 → fe(frontend)
    ...(kind === 'migrate' && { phase: body.phase === 'fe' ? 'fe' : 'be' }),
  };
  const analyze = kind === 'analyze', learn = kind === 'learn';
  if (analyze) Object.assign(c, { concurrency: 1, verify: '' });
  // 학습: TO-BE에서 실행(결과는 .harness/ 아래), 검증 명령 없음. 프롬프트는 파일별·종합 두 개
  if (learn) Object.assign(c, { cwd: 'tobe', verify: '', prompt: String(body.filePrompt || ''), mergePrompt: String(body.mergePrompt || ''), mergeOnly: !!body.roundId });
  if (learn ? (!c.mergeOnly && !c.prompt.trim()) || !c.mergePrompt.trim() : !c.prompt.trim()) throw new Error(analyze ? '분석 프롬프트가 비어 있습니다' : learn ? 'JSP 분석 프롬프트(파일별·종합)가 비어 있습니다' : '프롬프트 템플릿이 비어 있습니다');
  if (!body.asis || !(await fs.stat(c.asis).catch(() => null))?.isDirectory()) throw new Error('AS-IS 경로가 폴더가 아닙니다');
  if (!analyze && !learn && !c.tobe) throw new Error('TO-BE 경로를 입력하세요');
  if (c.tobe === c.asis) throw new Error('TO-BE는 AS-IS와 달라야 합니다');
  c.scanDirs = await resolveScanDirs(c.asis, body.scanDirs);
  tokenize(c.command);
  let files = analyze ? ['(AS-IS 분석)'] : (body.files || []).map(String);
  let round = null;
  if (learn && c.mergeOnly) {
    round = await readRound(c.asis, String(body.roundId));
    if (!['merge-failed', 'pending'].includes(round.status)) throw new Error(`종합만 다시 실행은 "종합 실패"·"승인 대기" 라운드만 됩니다 (지금: ${round.status})`);
    if (!round.notes.some(n => n.ok)) throw new Error('이 라운드에 성공한 노트가 없습니다');
    files = [];
  } else {
    if (!files.length) throw new Error('대상 파일을 선택하세요');
    if (learn && files.length > LEARN_MAX_FILES) throw new Error(`JSP 분석은 한 번에 ${LEARN_MAX_FILES}개까지 고를 수 있습니다 (권장 5개 이하, 지금 ${files.length}개)`);
  }
  if (!analyze) files.forEach(f => inside(c.asis, f));
  // FE는 BE 확인된 파일만. 확인 전에 FE를 돌리면 확인 안 된 API 위에 화면을 짓게 된다
  if (c.phase === 'fe') {
    const log = await readCodeLog(c.tobe);
    const notReady = files.filter(f => !log[posix(f)]?.confirmed);
    if (notReady.length) throw new Error(`FE는 BE 묶음을 TO-BE에 삽입한 파일만 실행할 수 있습니다. 삽입 안 된 파일 ${notReady.length}개: ${notReady.slice(0, 5).join(', ')}${notReady.length > 5 ? ' …' : ''}`);
  }
  // 결과 파일 탭이 보는 폴더: 이관은 TO-BE, 분석(전체 구조·JSP)은 콘솔의 AS-IS별 폴더
  c.outDir = analyze || learn ? analysisPaths(c.asis).root : c.phase === 'be' ? analysisPaths(c.asis).screens : c.tobe;
  if (!analyze) { await migrateOldLayout(c.tobe); await moveAnalysis(c.asis, c.tobe); }
  if (analyze || learn) await registerAsis(c.asis); // .profiles/index.json 에 AS-IS → 폴더 기록
  await fs.mkdir(c.outDir, { recursive: true });
  // 프로필도 env처럼 작업 생성 시점 내용으로 고정. 본문은 크니 jobMeta(config)에는 요약만
  let profileText = '';
  if (!analyze && c.useProfile) {
    const p = await readProfile(c.asis, c.tobe);
    if (p.exists && p.text.trim()) { profileText = p.text; c.profile = { rel: p.rel, chars: p.text.length, ok: p.validation?.ok ?? null, asisMatches: p.asisMatches }; }
  }
  // 아카이브: 이관·학습은 화면별 공통 항목을 넣는다. 없으면 이때 만든다(정적 추출)
  let archive = null;
  if (!analyze) {
    archive = await ensureArchive(c.asis).catch(() => null);
    c.archive = archive ? { builtAt: archive.builtAt, apis: archive.stats.apis, sqls: archive.stats.sqls, rfcs: archive.stats.rfcs, js: archive.stats.js } : null;
  }
  // 규칙 파일도 작업 생성 시점 내용으로 고정. 본문은 크니 config에는 요약만
  // 이 프로젝트의 규칙 폴더는 항상 맨 앞에. AS-IS·TO-BE는 대상일 뿐 규칙을 두는 곳이 아니다
  const rf = await resolveRuleSources([{ kind: 'path', path: PROJECT_RULES, label: 'docs/migration/rules' }]);
  Object.assign(c, { ruleFiles: rf.summary, ruleChars: rf.chars, ruleSkipped: rf.skipped });
  const llmInfo = await detectClaudeLlm(runCwd(c));
  c.llm = llmInfo.summary; // 기록용 (Claude Code 프리셋 기준)
  // Anthropic·Bedrock·Vertex 가 아니면(Base URL 지정) 로컬·프록시 LLM — 컨텍스트가 작을 수 있어 프롬프트 크기를 경고한다
  c.llmLocal = !['Anthropic', 'Amazon Bedrock', 'Google Vertex AI'].includes(llmInfo.provider);
  const id = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '-' + crypto.randomBytes(2).toString('hex');
  const tasks = files.map((file, n) => ({ id: `t${n + 1}`, file, ...(learn && { role: 'file' }), status: 'queued', log: [] }));
  if (learn) {
    // 라운드 번호 부여 + 기준 프로필 사본(종합이 읽는 것, 나중에 "이후 프로필이 바뀌었는지" 비교용)
    if (!round) {
      const n = await nextRoundNo(c.asis);
      round = { id: `r${n}`, n, status: 'running', files, createdAt: Date.now(), asis: c.asis, tobe: c.tobe, notes: files.map(file => ({ file, ok: null })) };
      const F = roundFiles(c.asis, round.id);
      await fs.mkdir(F.dir, { recursive: true });
      round.base = profileText ? { hash: sha(profileText), chars: profileText.length, rel: c.profile?.rel } : null;
      if (profileText) await fs.writeFile(F.base, profileText);
    }
    round.jobId = id; round.status = 'running';
    (round.jobs ||= []).push(id);
    c.round = round.id;
    tasks.push({ id: `t${tasks.length + 1}`, file: `(종합 ${round.id})`, role: 'merge', status: 'queued', log: [] });
    await writeRound(c.asis, round);
  }
  // env는 작업 생성 시점으로 고정(실행 중 추가 환경변수를 바꿔도 이 작업엔 영향 없음). 비밀값이 있을 수 있어 jobMeta에는 넣지 않음
  const job = { id, createdAt: Date.now(), status: 'queued', config: c, env: buildEnv(), profileText, rulesText: rf.text, tasks, round, archive };
  jobs.set(id, job);
  saveJob(job);
  runJob(job);
  return jobMeta(job);
}

/* ---------- 문서 팝업 (GET/PUT /api/doc) ---------- */
// root: tobe(TO-BE 아래, 주로 .harness/) | analysis(콘솔 .profiles/<AS-IS별>/ — 분석 노트·라운드) | profile(콘솔 .profiles/<AS-IS별>/) | asis(AS-IS 파일, 읽기 전용) | file(규칙 파일 절대 경로, 읽기 전용)
const DOC_MAX = 1e6;
async function docTarget(q) {
  const root = ['tobe', 'analysis', 'profile', 'asis'].includes(q.root) ? q.root : 'tobe';
  const rel = String(q.path || '');
  const tobe = q.tobe ? path.resolve(String(q.tobe)) : '', asis = q.asis ? path.resolve(String(q.asis)) : '';
  let editable = false;
  const base = root === 'tobe' ? tobe : root === 'asis' ? asis : !asis ? '' : root === 'analysis' ? analysisPaths(asis).root : profilePaths(asis).dir;
  if (!base) throw new Error(root === 'tobe' ? 'TO-BE 경로를 입력하세요' : 'AS-IS 경로를 입력하세요');
  const abs = inside(base, rel);
  const r = posix(path.relative(base, abs));
  const md = /\.md$/i.test(abs);
  if (root === 'profile') editable = md && r === 'asis-profile.md';
  if (root === 'tobe') editable = md && r.startsWith('.harness/'); // BE 인계 문서 등
  if (root === 'analysis' && md) {
    // 편집 가능: 분석 노트. 읽기 전용: 라운드 폴더 문서(분석 요약·기준 프로필 사본). 개정안은 승인 대기일 때만
    const m = r.match(/^rounds\/(r\d+)\/(.+)$/);
    if (!m) editable = true;
    else if (m[2] === 'profile.proposed.md') editable = (await readRound(asis, m[1]).catch(() => null))?.status === 'pending';
  }
  return { root, base, abs, rel: r, editable, asis, tobe };
}
async function readDoc(q) {
  const d = await docTarget(q);
  const st = await fs.stat(d.abs).catch(() => null);
  if (!st?.isFile()) throw new Error(`파일이 없습니다: ${d.rel}`);
  const content = st.size > DOC_MAX ? `(파일이 큼: ${st.size}바이트)` : await fs.readFile(d.abs, 'utf8');
  // 본문 백틱 경로 중 AS-IS에 실제로 있는 것 — 화면에서 링크로 보여 준다
  const asisLinks = d.asis && /\.(md|markdown|txt)$/i.test(d.abs) ? (await citedPaths(content, d.asis)).found : [];
  return { root: d.root, path: d.rel, abs: d.abs, title: path.basename(d.abs), content, mtime: st.mtimeMs, size: st.size, editable: d.editable && st.size <= DOC_MAX, asisLinks };
}
async function writeDoc(b) {
  const d = await docTarget(b);
  if (!/\.md$/i.test(d.abs)) throw new Error('md 문서만 저장할 수 있습니다');
  if (!d.editable) throw new Error('편집할 수 없는 문서입니다');
  const content = String(b.content ?? '');
  if (content.length > DOC_MAX) throw new Error('문서가 너무 큽니다');
  await fs.mkdir(path.dirname(d.abs), { recursive: true });
  await fs.writeFile(d.abs, content);
  return readDoc(b);
}

/* ---------- 사용법 질문 (POST /api/help/ask) ---------- */
// 콘솔 사용법을 자연어로 묻는다. README·docs 와 툴팁 설명을 시스템 프롬프트로 주고,
// 콘솔 폴더 안에서 읽기 도구(Read·Grep·Glob)만 허용해 문서에 없는 내용은 소스를 찾아 답하게 한다.
const HELP_DOCS = ['README.md', 'docs/migration/README.md', 'docs/harness/learning-mode.md', 'web/src/content/help.ts'];
const HELP_TOOLS = 'Read,Grep,Glob';
const HELP_TIMEOUT_MS = 5 * 60000;
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n) + '…(생략)' : s; };

async function helpSystemPrompt() {
  const docs = await Promise.all(HELP_DOCS.map(async rel =>
    `<document path="${rel}">\n${await fs.readFile(path.join(DIR, rel), 'utf8').catch(() => '(없음)')}\n</document>`));
  return `당신은 "코드 분석기"의 사용법 도우미입니다. 사용자는 이 콘솔 화면을 쓰는 사람입니다.

- 아래 문서를 근거로 한국어로 짧고 정확하게 답하세요. 화면에 보이는 이름(버튼·탭·입력 항목)을 그대로 쓰세요.
- 문서로 부족하면 작업 폴더(콘솔 소스: server/, web/src/, docs/)를 Read·Grep·Glob 으로 찾아 확인한 뒤 답하세요. 추측은 추측이라고 밝히세요.
- 파일을 고치거나 명령을 실행하지 마세요. 사용자가 할 일을 단계로 안내하세요.
- 답은 마크다운으로 씁니다. 필요할 때만 목록·표·코드 블록을 쓰고, 근거 파일은 끝에 \`경로\` 로 짧게 적으세요.

${docs.join('\n\n')}`;
}

function helpUserPrompt(b) {
  const parts = [];
  const history = (Array.isArray(b.history) ? b.history : []).slice(-10);
  if (history.length) {
    parts.push('지금까지의 대화:\n' + history.map(m => `[${m.role === 'assistant' ? '도우미' : '사용자'}] ${clip(m.text, 4000)}`).join('\n\n'));
  }
  if (b.topic?.key) {
    parts.push(`사용자는 화면의 "${clip(b.topic.label || b.topic.key, 80)}" 항목(도움말 키: ${clip(b.topic.key, 40)}) 툴팁을 보고 질문합니다. 툴팁 내용:\n${clip(b.topic.text, 4000)}`);
  }
  parts.push(`질문: ${clip(b.question, 4000)}`);
  return parts.join('\n\n');
}

/** 질문 하나에 claude -p 한 번. 브라우저가 연결을 끊으면(중지) 프로세스도 끝낸다 */
async function askHelp(b, res) {
  const question = String(b.question || '').trim();
  if (!question) throw new Error('질문을 입력하세요');
  await fs.mkdir(RUNS, { recursive: true });
  const sysFile = path.join(RUNS, `help-${crypto.randomBytes(6).toString('hex')}.md`);
  await fs.writeFile(sysFile, await helpSystemPrompt());
  const t0 = Date.now();
  const out = { answer: '', ok: false, model: null, ms: 0 };
  return new Promise(resolve => {
    let p, timedOut = false, settled = false;
    const err = outputCollector();
    const done = v => { if (settled) return; settled = true; clearTimeout(timer); fs.rm(sysFile, { force: true }).catch(() => {}); resolve(v); };
    const args = [claudeCmd(), '-p', '--output-format', 'stream-json', '--verbose', '--max-turns', '12',
      '--system-prompt-file', sysFile, '--tools', HELP_TOOLS, '--allowedTools', HELP_TOOLS];
    try { p = spawnCommand(args, { cwd: DIR, env: buildEnv(), detached: true }); }
    catch (e) { return done({ ...out, answer: e.message }); }
    const timer = setTimeout(() => { timedOut = true; killTree(p); }, HELP_TIMEOUT_MS);
    res.on('close', () => { if (!res.writableEnded) killTree(p); }); // 화면에서 중지
    const onLine = l => {
      let j; try { j = JSON.parse(l); } catch { return; }
      if (j.type === 'system' && j.subtype === 'init') out.model = j.model || null;
      if (j.type === 'result') { out.ok = !j.is_error && j.subtype === 'success'; out.answer = String(j.result ?? ''); if (!out.ok && !out.answer) out.answer = `응답 실패: ${j.subtype}`; }
    };
    const lines = lineSplitter(onLine);
    p.stdout.on('data', lines.push);
    p.stderr.on('data', err.push);
    p.on('error', e => done({ ...out, answer: e.code === 'ENOENT' ? 'claude 명령을 찾을 수 없습니다' : e.message, ms: Date.now() - t0 }));
    p.on('close', code => {
      lines.flush();
      if (timedOut) { out.ok = false; out.answer = `${HELP_TIMEOUT_MS / 60000}분 안에 답이 없어 중단했습니다`; }
      if (!out.answer) out.answer = err.text().trim().slice(0, 500) || `종료 코드 ${code}`;
      done({ ...out, ms: Date.now() - t0 });
    });
    p.stdin.end(helpUserPrompt({ ...b, question }));
  });
}

/* ---------- 라우팅 ---------- */
async function route(req, res, url) {
  const m = url.pathname.match(/^\/api\/jobs\/([\w-]+)(?:\/(.*))?$/);
  const job = m ? jobs.get(m[1]) : null;
  if (m && !job) throw new Error('작업이 없습니다');
  const sub = m?.[2] || '';

  if (req.method === 'GET' && url.pathname === '/api/fs') {
    let p = path.resolve(normalizeUserPath(url.searchParams.get('path')) || DIR); // 경로가 비어 있으면 이 콘솔 프로젝트 폴더부터
    if ((await fs.stat(p).catch(() => null))?.isFile()) p = path.dirname(p); // 파일 경로면 그 폴더부터
    const ents = await fs.readdir(p, { withFileTypes: true }).catch(e => {
      throw new Error(e.code === 'ENOENT' ? `폴더가 없습니다: ${p}` : e.code === 'EPERM' || e.code === 'EACCES' ? `이 폴더를 열 권한이 없습니다: ${p}` : e.message);
    });
    // 바로가기 폴더(Windows 정션·심볼릭 링크, OneDrive 등)는 Dirent 로는 폴더로 안 보이므로 따라가서 확인
    const kinds = await Promise.all(ents.map(async e => {
      if (!e.isSymbolicLink()) return e.isDirectory() ? 'dir' : e.isFile() ? 'file' : null;
      const st = await fs.stat(path.join(p, e.name)).catch(() => null);
      return st?.isDirectory() ? 'dir' : st?.isFile() ? 'file' : null;
    }));
    const names = kind => ents.filter((e, i) => kinds[i] === kind).map(e => e.name).sort((a, b) => a.localeCompare(b));
    const withFiles = url.searchParams.get('files') === '1';
    const showDir = n => (withFiles ? n !== '.git' : !n.startsWith('.')) && !(IS_WIN && isWinSystemDir(n));
    return {
      path: p, parent: path.dirname(p) !== p ? path.dirname(p) : null, sep: path.sep,
      // Windows: 드라이브 맨 위에서 다른 드라이브로 옮겨 갈 수 있게
      ...(IS_WIN && { drives: 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(d => `${d}:\\`).filter(d => fss.existsSync(d)) }),
      native: nativePicker(),
      dirs: names('dir').filter(showDir),
      ...(withFiles && { files: names('file') }),
    };
  }
  // OS 기본 폴더 선택 창 (Windows 탐색기 대화상자 / macOS Finder). 서버와 브라우저가 같은 컴퓨터일 때만 의미가 있다
  if (req.method === 'POST' && url.pathname === '/api/fs/pick') {
    const b = await readBody(req);
    const init = normalizeUserPath(b.init);
    const start = init && (await fs.stat(path.resolve(init)).catch(() => null))?.isDirectory() ? path.resolve(init) : '';
    return { path: await pickFolder(start) };
  }
  if (req.method === 'POST' && url.pathname === '/api/scan') {
    const b = await readBody(req);
    const root = path.resolve(String(b.asis || ''));
    if (!b.asis || !(await fs.stat(root).catch(() => null))?.isDirectory()) throw new Error('AS-IS 경로가 폴더가 아닙니다');
    const exts = String(b.exts || '.jsp').split(',').map(s => s.trim().toLowerCase()).filter(Boolean).map(s => s.startsWith('.') ? s : '.' + s);
    const include = new Set((Array.isArray(b.includeDirs) ? b.includeDirs : []).map(d => path.resolve(root, String(d))));
    const scanDirs = await resolveScanDirs(root, b.scanDirs, { strict: true });
    const { skipped, ...w } = await walk(root, { exts, include, dirs: scanDirs.map(d => path.join(root, d)) });
    await markFragments(root, w.files);
    return { root, ...w, scanDirs, skippedDirs: await countSkipped(root, skipped, exts), includedDirs: [...include].map(d => posix(path.relative(root, d))) };
  }
  if (req.method === 'GET' && url.pathname === '/api/settings') return settings;
  if (req.method === 'PUT' && url.pathname === '/api/settings') {
    const b = await readBody(req);
    if ('extraEnv' in b) settings.extraEnv = String(b.extraEnv);
    if ('claudePath' in b) settings.claudePath = resolveClaudeSetting(b.claudePath); // 폴더를 적으면 그 안의 claude 로, 없으면 오류
    await saveSettings();
    return settings;
  }
  if (req.method === 'GET' && url.pathname === '/api/claude/llm') {
    const cwd = url.searchParams.get('cwd');
    return detectClaudeLlm(cwd ? path.resolve(cwd) : '');
  }
  if (req.method === 'POST' && url.pathname === '/api/claude/test') {
    const cwd = String((await readBody(req)).cwd || '');
    const dir = cwd && (await fs.stat(path.resolve(cwd)).catch(() => null))?.isDirectory() ? path.resolve(cwd) : '';
    return testClaude(dir);
  }
  if (req.method === 'POST' && url.pathname === '/api/help/ask') return askHelp(await readBody(req), res);
  if (req.method === 'GET' && url.pathname === '/api/estimate') {
    const g = k => url.searchParams.get(k) || '';
    if (!['analyze', 'learn', 'migrate'].includes(g('kind'))) throw new Error('kind 는 analyze·learn·migrate 중 하나');
    return estimateTimes({ kind: g('kind'), phase: g('phase'), command: g('command'), llm: g('llm') });
  }
  if (req.method === 'GET' && url.pathname === '/api/jobs') return [...jobs.values()].map(j => ({ id: j.id, createdAt: j.createdAt, status: j.status, kind: j.config.kind, count: j.tasks.length }));
  if (req.method === 'POST' && url.pathname === '/api/jobs') return createJob({ ...(await readBody(req)), kind: 'migrate' });
  if (req.method === 'POST' && url.pathname === '/api/analyze') return createJob({ ...(await readBody(req)), kind: 'analyze' });
  // 코드 작성: BE 확인 / 확인 취소 (FE 실행 허용)
  // BE 묶음: 목록 · 상세 · API ID 저장 · TO-BE에 삽입 · 되돌리기
  if (url.pathname.startsWith('/api/code/bundle')) {
    const b = req.method === 'GET' ? Object.fromEntries(url.searchParams) : await readBody(req);
    if (!b.asis) throw new Error('AS-IS 경로를 입력하세요');
    if (!b.file) throw new Error('JSP를 고르세요');
    const asis = path.resolve(String(b.asis)), file = posix(String(b.file));
    inside(asis, file);
    if (req.method === 'GET' && url.pathname === '/api/code/bundles') return listBundles(asis, file);
    if (req.method === 'GET' && url.pathname === '/api/code/bundle') return bundleDetail(asis, file, String(b.id), String(b.tobe || ''));
    if (req.method === 'PUT' && url.pathname === '/api/code/bundle/apiid') return saveApiIds(asis, file, String(b.id), Array.isArray(b.ids) ? b.ids : []);
    if (req.method === 'POST' && url.pathname === '/api/code/bundle/insert') return insertBundle(asis, file, String(b.id), String(b.tobe || ''), { force: !!b.force, verify: String(b.verify || '') });
    if (req.method === 'POST' && url.pathname === '/api/code/bundle/undo') return undoBundle(asis, file, String(b.id));
  }
  if (req.method === 'POST' && url.pathname === '/api/code/confirm') {
    const b = await readBody(req);
    if (!b.tobe) throw new Error('TO-BE 경로를 입력하세요');
    const files = Array.isArray(b.files) ? b.files.map(String) : [];
    if (!files.length) throw new Error('대상 파일을 선택하세요');
    return confirmBe(path.resolve(String(b.tobe)), files, b.on !== false);
  }
  if (req.method === 'GET' && url.pathname === '/api/profile') {
    const asis = url.searchParams.get('asis'); const tobe = url.searchParams.get('tobe');
    if (!asis) throw new Error('AS-IS 경로를 입력하세요');
    return readProfile(path.resolve(asis), tobe ? path.resolve(tobe) : '');
  }
  if (req.method === 'GET' && url.pathname === '/api/profile/fingerprint') {
    const asis = url.searchParams.get('asis'); if (!asis) throw new Error('AS-IS 경로를 입력하세요');
    return { content: await fs.readFile(profilePaths(path.resolve(asis)).fpMd, 'utf8').catch(() => '') };
  }

  // 아카이브: 보기 / 다시 만들기 / 설명 고치기
  if (req.method === 'GET' && url.pathname === '/api/archive') {
    const asis = url.searchParams.get('asis'); if (!asis) throw new Error('AS-IS 경로를 입력하세요');
    return archiveView(asis, url.searchParams.get('tobe') || '');
  }
  if (req.method === 'POST' && url.pathname === '/api/archive/build') {
    const b = await readBody(req);
    const asis = path.resolve(String(b.asis || ''));
    if (!b.asis || !(await fs.stat(asis).catch(() => null))?.isDirectory()) throw new Error('AS-IS 경로가 폴더가 아닙니다');
    await saveArchive(asis, await buildArchive(asis));
    return archiveView(asis, String(b.tobe || ''));
  }
  if (req.method === 'PUT' && url.pathname === '/api/archive/desc') {
    const b = await readBody(req);
    if (!b.asis) throw new Error('AS-IS 경로를 입력하세요');
    const asis = path.resolve(String(b.asis)), key = String(b.key || ''), desc = String(b.desc ?? '').trim();
    const a = await loadArchive(asis);
    if (!a || !hasItem(a, key)) throw new Error(`아카이브에 없는 항목입니다: ${key}`);
    await updateDesc(asis, d => { if (desc) d[key] = { ...d[key], desc: desc.slice(0, 2000), by: 'user', at: Date.now() }; else delete d[key]; });
    return readDesc(asis);
  }
  if (req.method === 'GET' && url.pathname === '/api/doc') return readDoc(Object.fromEntries(url.searchParams));
  if (req.method === 'PUT' && url.pathname === '/api/doc') return writeDoc(await readBody(req));

  // JSP 분석
  if (req.method === 'POST' && url.pathname === '/api/learn') return createJob({ ...(await readBody(req)), kind: 'learn', roundId: undefined });
  // 분석 결과는 콘솔 .profiles/<AS-IS별>/ 에 있다. TO-BE는 코드 작성 기록용(없어도 됨) — 예전 위치(TO-BE·AS-IS/.harness)의 분석은 이때 옮긴다
  const asisOf = v => { if (!v) throw new Error('AS-IS 경로를 입력하세요'); return path.resolve(String(v)); };
  const asisQ = async () => { const a = asisOf(url.searchParams.get('asis')), t = url.searchParams.get('tobe'); await moveAnalysis(a, t ? path.resolve(t) : ''); return a; };
  const tobeOpt = v => (v ? path.resolve(String(v)) : '');
  if (req.method === 'GET' && url.pathname === '/api/learn/rounds') return listRounds(await asisQ());
  if (req.method === 'GET' && url.pathname === '/api/learn/status') return learnStatus(tobeOpt(url.searchParams.get('tobe')), await asisQ());
  if (req.method === 'POST' && url.pathname === '/api/screens/hints') {
    const b = await readBody(req);
    return screenHints(asisOf(b.asis), tobeOpt(b.tobe), Array.isArray(b.files) ? b.files : []);
  }
  const rm = url.pathname.match(/^\/api\/learn\/rounds\/(r\d+)(?:\/(approve|discard|merge))?$/);
  if (rm && req.method === 'GET' && !rm[2]) return roundDetail(await asisQ(), rm[1]);
  if (rm && req.method === 'POST' && rm[2]) {
    const b = await readBody(req);
    const asis = asisOf(b.asis);
    if (rm[2] === 'approve') return approveRound(asis, rm[1], typeof b.text === 'string' ? b.text : null);
    if (rm[2] === 'discard') {
      const r = await readRound(asis, rm[1]);
      if (!['pending', 'merge-failed', 'failed'].includes(r.status)) throw new Error(`버릴 수 없는 상태입니다: ${r.status}`);
      Object.assign(r, { status: 'discarded', discardedAt: Date.now() });
      await writeRound(asis, r);
      return r;
    }
    return createJob({ ...b, kind: 'learn', roundId: rm[1], files: [] }); // 종합만 다시 실행
  }

  if (job && req.method === 'GET' && sub === '') return jobMeta(job);
  if (job && req.method === 'GET' && sub === 'events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ type: 'snapshot', job: jobMeta(job) })}\n\n`);
    if (!listeners.has(job.id)) listeners.set(job.id, new Set());
    listeners.get(job.id).add(res);
    const ka = setInterval(() => res.write(': ka\n\n'), 25000);
    req.on('close', () => { clearInterval(ka); listeners.get(job.id)?.delete(res); });
    return undefined;
  }
  if (job && req.method === 'POST' && sub === 'stop') {
    job.stopping = true;
    for (const t of job.tasks) if (t.status === 'running') { t.stopped = true; killTree(t.proc); }
    return { ok: true };
  }
  if (job && req.method === 'POST' && sub === 'retry') {
    if (job.status === 'running') throw new Error('실행 중에는 재시도할 수 없습니다. 먼저 중지하세요');
    const b = await readBody(req);
    const ids = new Set(b.taskIds || job.tasks.filter(t => t.status !== 'done').map(t => t.id));
    // 학습: 파일 태스크를 다시 돌리면 종합도 다시 돌린다
    if (job.round && job.tasks.some(t => ids.has(t.id) && t.role === 'file')) for (const t of job.tasks) if (t.role === 'merge') ids.add(t.id);
    for (const t of job.tasks) if (ids.has(t.id)) { t.status = 'queued'; t.log = []; emitTask(job, t); }
    runJob(job);
    return { ok: true, count: ids.size };
  }
  const lm = sub.match(/^tasks\/(\w+)\/log$/);
  if (job && req.method === 'GET' && lm) {
    const t = job.tasks.find(x => x.id === lm[1]); if (!t) throw new Error('태스크가 없습니다');
    return t.log;
  }
  if (job && req.method === 'GET' && sub === 'tree') { const { skipped, ...w } = await walk(job.config.outDir || job.config.tobe, { limit: 5000, since: job.createdAt }); return w; }
  if (job && req.method === 'GET' && sub === 'file') {
    const abs = inside(job.config.outDir || job.config.tobe, url.searchParams.get('rel') || '');
    const st = await fs.stat(abs);
    if (st.size > 1e6) return { rel: url.searchParams.get('rel'), content: `(파일이 큼: ${st.size}바이트)` };
    return { rel: url.searchParams.get('rel'), content: await fs.readFile(abs, 'utf8') };
  }
  send(res, 404, { error: '없는 API' });
  return undefined;
}

/* ---------- 화면 (web/dist: React 빌드 결과) ---------- */
const WEB = path.join(DIR, 'web', 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json' };
async function serveWeb(res, pathname) {
  if (pathname === '/' || pathname === '/index.html') {
    const html = await fs.readFile(path.join(WEB, 'index.html'), 'utf8').catch(() => null);
    if (html == null) return send(res, 503, '화면이 빌드되지 않았습니다. jsp-harness 폴더에서 npm install && npm run build 를 실행하세요.', 'text/plain');
    return send(res, 200, html.replace('__TOKEN__', TOKEN), 'text/html'); // 실행별 토큰을 페이지에 심음
  }
  let abs;
  try { abs = inside(WEB, decodeURIComponent(pathname).replace(/^\/+/, '')); } catch { return send(res, 403, { error: '허용되지 않은 경로' }); }
  const body = await fs.readFile(abs).catch(() => null);
  if (!body) return send(res, 404, { error: 'not found' });
  const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream';
  // 빌드 파일 이름에 해시가 붙어 있어 오래 캐시해도 됨
  res.writeHead(200, { 'Content-Type': type.startsWith('text/') ? `${type}; charset=utf-8` : type, 'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-store' });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host || '';
    if (!ALLOWED_HOSTS.has(host)) return send(res, 403, { error: 'host 거부' });            // DNS rebinding 방지
    if (req.headers.origin && !ALLOWED_ORIGINS.has(req.headers.origin)) return send(res, 403, { error: 'origin 거부' });
    const url = new URL(req.url, `http://${host}`);
    if (req.method === 'GET' && !url.pathname.startsWith('/api/')) return serveWeb(res, url.pathname);
    if ((req.headers['x-token'] || url.searchParams.get('token')) !== TOKEN) return send(res, 401, { error: '토큰 불일치 — 페이지를 새로고침하세요' });
    const out = await route(req, res, url);
    if (out !== undefined && !res.headersSent) send(res, 200, out);
  } catch (e) {
    if (!res.headersSent) send(res, 400, { error: e.message });
  }
});

server.listen(PORT, HOST, () => console.log(`코드 분석기: http://${HOST}:${PORT}/`));
const shutdown = () => { for (const j of jobs.values()) for (const t of j.tasks) killTree(t.proc, { sync: true }); process.exit(0); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
