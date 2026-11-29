// OS별 프로세스 실행 — server.mjs 가 쓴다 (의존성 없음)
// 서버가 도는 OS(process.platform)를 보고 알아서 맞춘다. 화면·명령 템플릿은 OS와 상관없이 같다.
// Windows: npm 전역 설치(claude.cmd 같은 .cmd 래퍼) 실행, 명령줄 길이 제한, cmd.exe 셸, taskkill 로 프로세스 트리 종료
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const IS_WIN = process.platform === 'win32';
const WIN_CMDLINE_MAX = 30000; // CreateProcess 한도 32,767자에서 여유를 둔 값
const WIN_CMD_EXE_MAX = 8000;  // cmd.exe 를 거칠 때 한도 8,191자

// Windows 환경변수 이름은 대소문자를 가리지 않는다 (Path / PATH)
export const envGet = (env, name) => { const k = Object.keys(env).find(k => k.toUpperCase() === name); return k ? env[k] : undefined; };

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
