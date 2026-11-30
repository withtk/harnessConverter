// OS별 프로세스 실행 — server.mjs 가 쓴다 (의존성 없음)
// 서버가 도는 OS(process.platform)를 보고 알아서 맞춘다. 화면·명령 템플릿은 OS와 상관없이 같다.
// Windows: npm 전역 설치(claude.cmd 같은 .cmd 래퍼) 실행, 명령줄 길이 제한, cmd.exe 셸, taskkill 로 프로세스 트리 종료
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const IS_WIN = process.platform === 'win32';
const WIN_CMDLINE_MAX = 30000; // CreateProcess 한도 32,767자에서 여유를 둔 값
const WIN_CMD_EXE_MAX = 8000;  // cmd.exe 를 거칠 때 한도 8,191자

/* ---------- 자식 프로세스 출력 디코딩 ---------- */
// Claude Code(node)는 UTF-8 로 쓰지만, Windows 의 cmd.exe·시스템 오류·일부 도구는 콘솔 코드 페이지로 쓴다.
// 한국어 Windows 는 949(CP949/EUC-KR) → UTF-8 로 읽으면 글자가 깨진다. UTF-8 로 안 읽히는 줄만 코드 페이지로 다시 읽는다.
const CODEPAGE_LABELS = { 949: 'euc-kr', 51949: 'euc-kr', 932: 'shift_jis', 936: 'gbk', 950: 'big5', 437: 'ibm866', 850: 'windows-1252', 1252: 'windows-1252' };
const utf8Strict = new TextDecoder('utf-8', { fatal: true });
let winDecoder; // 처음 필요할 때 한 번만 정한다
function legacyDecoder() {
  if (winDecoder !== undefined) return winDecoder;
  let cp = null;
  try { cp = Number(spawnSync('cmd.exe', ['/d', '/c', 'chcp'], { windowsHide: true, timeout: 5000 }).stdout?.toString('latin1').match(/(\d{3,5})/)?.[1]) || null; } catch {}
  // chcp 를 못 읽으면 한국어 Windows 로 가정
  const label = cp === 65001 ? null : CODEPAGE_LABELS[cp] || (cp ? `windows-${cp}` : 'euc-kr');
  try { winDecoder = label ? new TextDecoder(label) : null; } catch { winDecoder = null; }
  return winDecoder;
}
/** 프로세스 출력 바이트 → 문자열. UTF-8 이 아니면 (Windows 에서) 콘솔 코드 페이지로 */
export function decodeOutput(buf, { win = IS_WIN, decoder } = {}) {
  if (!buf?.length) return '';
  let s;
  try { s = utf8Strict.decode(buf); } catch {
    const d = decoder ?? (win ? legacyDecoder() : null);
    s = d ? d.decode(buf) : Buffer.from(buf).toString('utf8');
  }
  return stripAnsi(s);
}

// 터미널 제어 코드(색·커서 이동·창 제목 등). 색을 꺼도 넣는 도구가 있어 읽을 때 한 번 더 지운다
const ANSI_RE = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|[\x1b\x9b][[\]()#;?]*(?:\d{1,4}(?:[;:]\d{0,4})*)?[\dA-PR-TZcf-nq-uy=><~]|\x1b[@-Z\\-_]/g;
/** 색 코드 등 터미널 제어 문자 제거. 줄 안의 \r(진행률 덮어쓰기)는 마지막 내용만 남긴다 */
export function stripAnsi(s) {
  return String(s).replace(ANSI_RE, '').split('\n').map(line => {
    const body = line.replace(/\r$/, ''), cut = body.lastIndexOf('\r');
    return (cut >= 0 ? body.slice(cut + 1) : body) + (body.length < line.length ? '\r' : '');
  }).join('\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
}
/** 바이트 단위로 줄을 나눈 뒤 줄마다 디코딩 (청크 경계에서 한글 한 글자가 잘려도 안 깨지게) */
export function lineSplitter(onLine, opts) {
  let rest = Buffer.alloc(0);
  const emit = b => onLine(decodeOutput(b[b.length - 1] === 0x0d ? b.subarray(0, -1) : b, opts));
  return {
    push(chunk) {
      let buf = rest.length ? Buffer.concat([rest, chunk]) : Buffer.from(chunk);
      for (let i; (i = buf.indexOf(0x0a)) !== -1; buf = buf.subarray(i + 1)) emit(buf.subarray(0, i));
      rest = buf;
    },
    flush() { if (rest.length) emit(rest); rest = Buffer.alloc(0); },
  };
}
/** 출력을 모았다가 끝에 한 번에 디코딩 */
export function outputCollector(opts) {
  const parts = [];
  return { push: c => { parts.push(Buffer.from(c)); }, text: () => decodeOutput(Buffer.concat(parts), opts) };
}

// Windows 환경변수 이름은 대소문자를 가리지 않는다 (Path / PATH)
export const envGet = (env, name) => { const k = Object.keys(env).find(k => k.toUpperCase() === name); return k ? env[k] : undefined; };

/* ---------- claude 실행 파일 찾기 (설정 화면의 경로 지정·후보 목록) ---------- */
const CLAUDE_NAMES = IS_WIN ? ['claude.exe', 'claude.cmd', 'claude.bat'] : ['claude'];
const isFile = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const subdirs = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name); } catch { return []; } };

/** 이 명령이 PATH 에서 실제로 잡히는 파일 (없으면 null) */
export function whichCommand(cmd, env = process.env) {
  if (IS_WIN) return whichWin(cmd, env);
  for (const d of String(envGet(env, 'PATH') || '').split(':').filter(Boolean)) {
    const f = path.join(d, cmd);
    if (isFile(f)) return f;
  }
  return null;
}

/**
 * 설정에 적은 claude 경로 → 실행할 파일. 폴더를 적으면 그 안(또는 bin/)의 claude 를 찾는다.
 * 비어 있으면 ''(PATH 의 claude 사용). 못 찾으면 오류
 */
export function resolveClaudeSetting(input) {
  const p = normalizeUserPath(input);
  if (!p) return '';
  const abs = path.resolve(p);
  let st = null; try { st = fs.statSync(abs); } catch {}
  if (st?.isFile()) return abs;
  if (st?.isDirectory()) {
    for (const d of [abs, path.join(abs, 'bin')]) for (const n of CLAUDE_NAMES) if (isFile(path.join(d, n))) return path.join(d, n);
    throw new Error(`이 폴더에 claude 실행 파일이 없습니다: ${abs} (찾은 이름: ${CLAUDE_NAMES.join(', ')})`);
  }
  // Windows: 확장자 없이 적은 경우
  if (IS_WIN && !path.extname(abs)) for (const e of ['.exe', '.cmd', '.bat']) if (isFile(abs + e)) return abs + e;
  throw new Error(`파일이 없습니다: ${abs}`);
}

/**
 * claude 가 있을 만한 곳: PATH, 네이티브 설치(~/.local/bin), npm 전역, fnm·nvm 의 노드 버전별 전역 설치.
 * fnm 은 셸마다 PATH 를 바꾸므로(fnm env) 서버를 띄운 셸에 따라 PATH 에 안 잡힐 수 있다
 */
export function claudeCandidates(env = process.env) {
  const home = os.homedir(), dirs = [];
  const sep = IS_WIN ? ';' : ':';
  dirs.push(...String(envGet(env, 'PATH') || '').split(sep).map(d => d.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean));
  dirs.push(path.join(home, '.local', 'bin'));
  const appData = envGet(env, 'APPDATA') || path.join(home, 'AppData', 'Roaming');
  const localAppData = envGet(env, 'LOCALAPPDATA') || path.join(home, 'AppData', 'Local');
  if (IS_WIN) dirs.push(path.join(appData, 'npm'));
  // fnm: <루트>/node-versions/<버전>/installation (Windows) · …/installation/bin (macOS·Linux)
  const fnmRoots = [envGet(env, 'FNM_DIR'), path.join(appData, 'fnm'), path.join(localAppData, 'fnm'),
    path.join(home, '.local', 'share', 'fnm'), path.join(home, 'Library', 'Application Support', 'fnm'), path.join(home, '.fnm')].filter(Boolean);
  for (const r of fnmRoots) for (const v of subdirs(path.join(r, 'node-versions'))) {
    dirs.push(IS_WIN ? path.join(r, 'node-versions', v, 'installation') : path.join(r, 'node-versions', v, 'installation', 'bin'));
  }
  // nvm-windows: <NVM_HOME>/<버전> · nvm: ~/.nvm/versions/node/<버전>/bin
  const nvmHome = envGet(env, 'NVM_HOME');
  if (nvmHome) for (const v of subdirs(nvmHome)) dirs.push(path.join(nvmHome, v));
  for (const v of subdirs(path.join(home, '.nvm', 'versions', 'node'))) dirs.push(path.join(home, '.nvm', 'versions', 'node', v, 'bin'));
  const out = [], seen = new Set();
  for (const d of dirs) for (const n of CLAUDE_NAMES) {
    const f = path.join(d, n), key = IS_WIN ? f.toLowerCase() : f;
    if (!seen.has(key) && isFile(f)) { seen.add(key); out.push(f); }
  }
  return out;
}

/** PATH·PATHEXT 로 Windows 실행 파일을 찾는다: 'claude' → …\npm\claude.cmd. P 는 테스트용 경로 모듈 */
export function whichWin(cmd, env, cwd, P = path.win32) {
  const exts = String(envGet(env, 'PATHEXT') || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
  const names = P.extname(cmd) ? [cmd] : exts.map(e => cmd + e.toLowerCase());
  const dirs = /[\\/]/.test(cmd) ? [P.resolve(cwd || process.cwd())]
    : String(envGet(env, 'PATH') || '').split(';').map(d => d.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean);
  for (const d of dirs) for (const n of names) {
    const f = P.resolve(d, n);
    try { if (fs.statSync(f).isFile()) return f; } catch {}
  }
  return null;
}

/** npm 이 만든 .cmd 래퍼에서 실제 실행 대상(js 스크립트나 exe)을 꺼낸다. 모르는 형식이면 null */
export function parseCmdShim(text, dir, P = path.win32) {
  const targets = [...String(text).matchAll(/"%~?dp0%?\\([^"%]+)"/gi)].map(m => m[1]).filter(t => !/(^|\\)node(\.exe)?$/i.test(t));
  return targets.length ? P.resolve(dir, targets[targets.length - 1].split('\\').join(P.sep)) : null;
}

// cmd.exe 를 거칠 때의 인자 따옴표·메타문자 처리 (cross-spawn 과 같은 방식)
const CMD_META = /([()\][%!^"`<>&|;, *?])/g;
export function quoteCmdArg(a) {
  const s = `"${String(a).replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, '$1$1')}"`;
  return s.replace(CMD_META, '^$1');
}
// CreateProcess 가 받는 명령줄 길이 (libuv 의 따옴표 규칙에 맞춘 넉넉한 근사치)
const winArgLen = a => (/[\s"]/.test(a) || !a ? a.length + 2 + (a.match(/["\\]/g)?.length || 0) : a.length);

/**
 * argv → 실제로 spawn 할 { file, args, verbatim, shell, via }.
 * macOS·Linux 는 그대로. Windows 는 .cmd/.bat 래퍼를 셸 없이 못 띄우므로
 *  - npm 래퍼면 그 안의 대상을 직접 실행 (js → node 스크립트, exe → exe): 따옴표 문제·8,191자 제한 없음
 *  - 모르는 .cmd/.bat 이면 cmd.exe /d /s /c 로 감싸 인자를 이스케이프
 * o: 테스트용 { win, P }
 */
export function resolveCommand(argv, env = process.env, cwd, o = {}) {
  const win = o.win ?? IS_WIN, P = o.P ?? path.win32;
  const [cmd, ...args] = argv;
  if (!win) return { file: cmd, args, via: null };
  const found = whichWin(cmd, env, cwd, P);
  if (!found || /\.(exe|com)$/i.test(found)) return { file: found || cmd, args, via: null };
  if (/\.(cmd|bat)$/i.test(found)) {
    let target = null;
    try { target = parseCmdShim(fs.readFileSync(found, 'utf8'), P.dirname(found), P); } catch {}
    if (target && /\.[cm]?js$/i.test(target) && fs.existsSync(target)) {
      const localNode = P.join(P.dirname(found), 'node.exe');
      return { file: fs.existsSync(localNode) ? localNode : process.execPath, args: [target, ...args], via: found };
    }
    if (target && /\.exe$/i.test(target) && fs.existsSync(target)) return { file: target, args, via: found };
    const line = [found, ...args].map(quoteCmdArg).join(' ');
    return { file: envGet(env, 'COMSPEC') || 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], verbatim: true, shell: true, via: found };
  }
  return { file: found, args, via: null };
}

/** 이 명령을 Windows 에서 띄울 때의 명령줄 길이와 한도 */
export function winCmdLine(r) {
  if (r.shell) return { len: r.args.reduce((n, a) => n + a.length + 1, r.file.length), max: WIN_CMD_EXE_MAX };
  return { len: [r.file, ...r.args].reduce((n, a) => n + winArgLen(a) + 1, 0), max: WIN_CMDLINE_MAX };
}

/** 셸 문자열 실행 (검증 명령): Windows 는 cmd.exe, 그 밖은 /bin/sh */
export const shellCommand = (cmd, env = process.env, win = IS_WIN) => win
  ? { file: envGet(env, 'COMSPEC') || 'cmd.exe', args: ['/d', '/s', '/c', `"${cmd}"`], verbatim: true, shell: true, via: null }
  : { file: '/bin/sh', args: ['-c', cmd], via: null };

/** resolveCommand 결과로 spawn. detached 는 macOS·Linux 에서만 (프로세스 그룹째 종료하려고) */
export function spawnResolved(r, opts = {}) {
  const p = spawn(r.file, r.args, { ...opts, windowsHide: true, ...(r.verbatim && { windowsVerbatimArguments: true }), detached: !IS_WIN && !!opts.detached });
  p.resolved = r;
  return p;
}
export const spawnCommand = (argv, opts = {}) => spawnResolved(resolveCommand(argv, opts.env || process.env, opts.cwd), opts);

/* ---------- 폴더 선택 (Windows 10 탐색기 호환) ---------- */

/**
 * 사용자가 붙여 넣은 경로 정리.
 * - 탐색기 "경로로 복사"(Shift+우클릭)는 "C:\work\asis" 처럼 큰따옴표가 붙는다
 * - "C:" 만 쓰면 path.resolve 가 그 드라이브의 현재 폴더로 풀리므로 "C:\" 로
 */
export function normalizeUserPath(p, win = IS_WIN) {
  let s = String(p ?? '').trim().replace(/^"(.*)"$/s, '$1').replace(/^'(.*)'$/s, '$1').trim();
  if (win && /^[A-Za-z]:$/.test(s)) s += '\\';
  return s;
}

// Windows 드라이브 맨 위의 시스템 폴더: 열면 권한 오류(EPERM)만 나므로 목록에서 뺀다
const WIN_SYSTEM_DIRS = new Set(['system volume information', 'recovery', 'config.msi', 'documents and settings', 'msocache', 'perflogs']);
export const isWinSystemDir = name => name.startsWith('$') || WIN_SYSTEM_DIRS.has(name.toLowerCase());

/** 이 OS 의 기본 폴더 선택 창 종류. 없으면 null (화면에서 버튼을 숨김) */
export const nativePicker = (platform = process.platform) =>
  platform === 'win32' ? 'explorer' : platform === 'darwin' ? 'finder' : null;

// Windows: PowerShell 5.1(Windows 10 기본) + WinForms FolderBrowserDialog. 브라우저 뒤에 숨지 않게 TopMost 폼을 주인으로 둔다.
// 한글이 깨지지 않게 스크립트는 -EncodedCommand(UTF-16LE), 시작 경로는 환경변수, 결과는 UTF-8 로 받는다
const WIN_PICK_PS = `
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true; $owner.ShowInTaskbar = $false; $owner.StartPosition = 'CenterScreen'; $owner.Opacity = 0
$owner.Show(); $owner.Activate()
$d = New-Object System.Windows.Forms.FolderBrowserDialog
$d.Description = '폴더를 선택하세요'
$d.ShowNewFolderButton = $false
if ($env:HARNESS_PICK_INIT -and (Test-Path -LiteralPath $env:HARNESS_PICK_INIT -PathType Container)) { $d.SelectedPath = $env:HARNESS_PICK_INIT }
$r = $d.ShowDialog($owner)
$owner.Close()
if ($r -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($d.SelectedPath) }
`;

/** 기본 폴더 선택 창을 띄울 명령. init: 처음 보여 줄 폴더 */
export function pickFolderCommand(init = '', platform = process.platform) {
  if (platform === 'win32') {
    const encoded = Buffer.from(WIN_PICK_PS, 'utf16le').toString('base64');
    return { file: 'powershell.exe', args: ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], env: { HARNESS_PICK_INIT: init } };
  }
  if (platform === 'darwin') {
    const loc = init ? ` default location (POSIX file ${JSON.stringify(init)})` : '';
    // 취소하면 오류 -128 → 빈 결과
    const script = `try\nreturn POSIX path of (choose folder with prompt "폴더를 선택하세요"${loc})\non error number -128\nreturn ""\nend try`;
    return { file: 'osascript', args: ['-e', script], env: {} };
  }
  return null;
}

/** 끝의 구분자 제거 (드라이브 맨 위 C:\ 와 / 는 그대로) */
export const trimTrailingSep = p => (/^[A-Za-z]:\\$/.test(p) || p === '/' ? p : p.replace(/[\\/]+$/, ''));

/** 기본 폴더 선택 창을 띄우고 고른 경로를 돌려준다. 취소면 null */
export function pickFolder(init = '') {
  const c = pickFolderCommand(init);
  if (!c) return Promise.reject(new Error('이 OS 에서는 기본 폴더 선택 창을 쓸 수 없습니다 — 목록에서 고르세요'));
  return new Promise((resolve, reject) => {
    const p = spawn(c.file, c.args, { env: { ...process.env, ...c.env }, windowsHide: true });
    const out = outputCollector(), err = outputCollector();
    p.stdout.on('data', out.push);
    p.stderr.on('data', err.push);
    p.on('error', e => reject(new Error(`폴더 선택 창을 띄우지 못했습니다 (${c.file}): ${e.message}`)));
    p.on('close', code => {
      const picked = trimTrailingSep(out.text().replace(/^\uFEFF/, '').trim());
      if (picked) resolve(picked);
      else if (code === 0) resolve(null);
      else reject(new Error(`폴더 선택 창 오류 (종료 코드 ${code}): ${err.text().trim().slice(0, 300)}`));
    });
  });
}

/**
 * 프로세스와 그 자식들까지 종료.
 * macOS·Linux: 프로세스 그룹에 SIGTERM, 5초 뒤 SIGKILL. Windows: taskkill /T /F (sync 면 끝날 때까지 기다림 — 서버 종료 때)
 */
export function killTree(p, { sync = false } = {}) {
  if (!p || p.exitCode !== null || p.signalCode) return;
  if (IS_WIN) {
    const args = ['/pid', String(p.pid), '/T', '/F'];
    try { if (sync) spawnSync('taskkill', args, { stdio: 'ignore', windowsHide: true }); else spawn('taskkill', args, { stdio: 'ignore', windowsHide: true }).on('error', () => p.kill()); }
    catch { try { p.kill(); } catch {} }
    return;
  }
  try { process.kill(-p.pid, 'SIGTERM'); } catch { try { p.kill('SIGTERM'); } catch {} }
  setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, 5000).unref();
}
