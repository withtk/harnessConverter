// 앱 데이터 저장소 — 설정·명령 기록·실행 로그 (.data/, git 제외)
import fs from 'node:fs/promises';
import fss from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // Windows 경로도 맞게
export const DATA_DIR = path.join(APP_DIR, '.data');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const RUNS_DIR = path.join(DATA_DIR, 'runs');
fss.mkdirSync(RUNS_DIR, { recursive: true });

/* ---------- 설정 ---------- */
export const DEFAULT_DENY = ['Bash(rm -rf:*)', 'Bash(sudo:*)', 'Bash(git push --force:*)'];

/**
 * Agent SDK 정보 — SDK 는 이 컴퓨터용 Claude Code 실행 파일을 함께 설치한다
 * (@anthropic-ai/claude-agent-sdk-<OS>-<CPU>). 설정에 claude 경로가 없으면 그것을 쓴다.
 */
const require = createRequire(import.meta.url);
export function sdkInfo() {
  let version = null;
  // SDK 의 exports 에 package.json 이 없어 require.resolve 로는 못 읽는다 → 설치 위치에서 직접 읽음
  try { version = JSON.parse(fss.readFileSync(path.join(APP_DIR, 'node_modules/@anthropic-ai/claude-agent-sdk/package.json'), 'utf8')).version; } catch {}
  const plat = `${process.platform}-${process.arch}`;
  let bundled = null;
  for (const pkg of [`@anthropic-ai/claude-agent-sdk-${plat}`, `@anthropic-ai/claude-agent-sdk-${plat}-musl`]) {
    try {
      const dir = path.dirname(require.resolve(`${pkg}/package.json`));
      const bin = path.join(dir, process.platform === 'win32' ? 'claude.exe' : 'claude');
      if (fss.existsSync(bin)) { bundled = bin; break; }
    } catch {}
  }
  return { version, platform: plat, bundled };
}

const defaults = () => ({
  projectDir: process.env.PROJECT_DIR || process.cwd(),
  recentProjects: [],
  claudePath: '',            // 비면 SDK 에 들어 있는 Claude Code 를 쓴다
  authMode: 'cli',           // cli: claude 에 로그인된 계정 그대로 / apiKey: 아래 키 사용
  apiKey: '',
  model: '',                 // 비면 Claude Code 기본값
  permissionMode: 'default', // default | acceptEdits | plan | bypassPermissions
  autoApprove: false,        // 모든 승인 질문에 자동으로 "허용"
  autoAnswerQuestions: false,// AskUserQuestion 에 첫 번째 선택지로 자동 답변
  denyRules: DEFAULT_DENY,   // 자동승인이어도 막을 규칙 (disallowedTools)
  mdDir: 'claude-docs',      // 프로젝트 안, 생성 문서(.md)를 쌓는 폴더
  saveResultMd: true,        // 명령이 끝나면 결과를 md 로 저장 (Claude 가 직접 md 를 썼거나 답이 짧으면 생략)
  extraEnv: '',              // KEY=VALUE 줄
});

let settings = defaults();
try { settings = { ...settings, ...JSON.parse(fss.readFileSync(SETTINGS_FILE, 'utf8')) }; } catch {}

export const getSettings = () => settings;
/** 설정에 지정한 claude 경로 ('' = SDK 내장) */
export const claudePath = () => (settings.claudePath || '').trim();

/** 브라우저로 보낼 설정 — API 키 값은 보내지 않는다 */
export function publicSettings() {
  const { apiKey, ...rest } = settings;
  const sdk = sdkInfo();
  return { ...rest, hasApiKey: Boolean(apiKey), resolvedClaudePath: claudePath() || sdk.bundled || '', sdk };
}

export async function updateSettings(patch) {
  const next = { ...settings };
  const str = k => { if (typeof patch[k] === 'string') next[k] = patch[k]; };
  const bool = k => { if (typeof patch[k] === 'boolean') next[k] = patch[k]; };
  ['claudePath', 'model', 'extraEnv'].forEach(str);
  ['autoApprove', 'autoAnswerQuestions', 'saveResultMd'].forEach(bool);
  if (['cli', 'apiKey'].includes(patch.authMode)) next.authMode = patch.authMode;
  if (['default', 'acceptEdits', 'plan', 'bypassPermissions'].includes(patch.permissionMode)) next.permissionMode = patch.permissionMode;
  if (typeof patch.apiKey === 'string') next.apiKey = patch.apiKey.trim(); // '' 이면 지움
  if (Array.isArray(patch.denyRules)) next.denyRules = patch.denyRules.map(String).map(s => s.trim()).filter(Boolean);
  if (typeof patch.mdDir === 'string') {
    const d = patch.mdDir.trim().replace(/^\/+/, '');
    if (!d || d.split(/[\\/]/).includes('..')) throw new Error('문서 폴더는 프로젝트 안의 상대 경로여야 합니다');
    next.mdDir = d;
  }
  if (typeof patch.projectDir === 'string' && patch.projectDir.trim()) {
    const p = path.resolve(patch.projectDir.trim().replace(/^~(?=\/|$)/, os.homedir()));
    const st = await fs.stat(p).catch(() => null);
    if (!st?.isDirectory()) throw new Error(`폴더가 없습니다: ${p}`);
    next.projectDir = p;
  }
  next.recentProjects = [next.projectDir, ...(settings.recentProjects || []).filter(p => p !== next.projectDir)].slice(0, 10);
  settings = next;
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(settings, null, 2), { mode: 0o600 });
  return publicSettings();
}

export function parseEnvLines(s) {
  const out = {};
  for (const line of String(s || '').split(/\r?\n/)) {
    const t = line.trim(); if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('='); if (i < 1) continue;
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

/** claude 프로세스 환경변수 — 연결 방식에 따라 API 키를 넣거나 뺀다 */
export function claudeEnv() {
  const env = { ...process.env, ...parseEnvLines(settings.extraEnv) };
  if (settings.authMode === 'apiKey' && settings.apiKey) env.ANTHROPIC_API_KEY = settings.apiKey;
  if (settings.authMode === 'cli') delete env.ANTHROPIC_API_KEY; // 로그인 계정을 쓰도록
  return env;
}

/* ---------- 명령 기록 ---------- */
let history = [];
try { history = JSON.parse(fss.readFileSync(HISTORY_FILE, 'utf8')); } catch {}
let saving = Promise.resolve();
const persistHistory = () => (saving = saving.then(() => fs.writeFile(HISTORY_FILE, JSON.stringify(history, null, 2))).catch(() => {}));

export const listHistory = () => history;
export function addHistory(entry) { history.unshift(entry); history = history.slice(0, 500); persistHistory(); }
export function patchHistory(id, patch) {
  const h = history.find(x => x.id === id); if (!h) return;
  Object.assign(h, patch); persistHistory();
}
export async function clearHistory() {
  history = []; persistHistory();
  for (const f of await fs.readdir(RUNS_DIR).catch(() => [])) await fs.rm(path.join(RUNS_DIR, f), { force: true });
}

/* ---------- 실행 로그 (실행마다 jsonl) ---------- */
const runFile = id => path.join(RUNS_DIR, `${id.replace(/[^\w-]/g, '')}.jsonl`);
export const appendRunEvent = (id, ev) => fs.appendFile(runFile(id), JSON.stringify(ev) + '\n').catch(() => {});
export async function readRunEvents(id) {
  const txt = await fs.readFile(runFile(id), 'utf8').catch(() => '');
  return txt.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
