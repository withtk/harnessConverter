#!/usr/bin/env node
// Claude Code Web — 로컬 서버 (127.0.0.1 전용)
// 브라우저(web/ React 앱, 빌드 결과 web/dist) ↔ 이 서버 ↔ Agent SDK ↔ claude CLI
import http from 'node:http';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { APP_DIR, DATA_DIR, publicSettings, updateSettings, listHistory, clearHistory, readRunEvents, getSettings } from './store.mjs';
import { listDocs, readDoc } from './docs.mjs';
import { llmState, onLlmChange, recheckLlm, startLlmChecks } from './llm.mjs';
// Agent SDK 는 harnessConverter 루트가 아니라 이 폴더(claudeCodeWeb)에 따로 설치한다
try { await import('@anthropic-ai/claude-agent-sdk'); }
catch (e) {
  console.error(`\n[Claude Code Web] Claude Agent SDK 를 찾을 수 없습니다 (${e.code || e.message}).`);
  console.error(`  claudeCodeWeb 폴더에서 설치하세요 (harnessConverter 루트의 npm install 로는 설치되지 않습니다):\n`);
  console.error(`    cd "${APP_DIR}"`);
  console.error('    npm install');
  console.error('    npm run build');
  console.error('    npm start\n');
  process.exit(1);
}
const { inspect, lastInspect, status, startRun, stopRun, answerApproval, flushPendingIfAuto, subscribe } = await import('./claude.mjs');

const PORT = Number(process.env.PORT) || 4327;
const HOST = '127.0.0.1';
// 토큰은 .data/token 에 두어, 서버를 다시 켜도 열려 있던 화면이 그대로 다시 붙는다
const TOKEN = process.env.CCW_TOKEN || (() => {
  const f = path.join(DATA_DIR, 'token');
  try { const t = fss.readFileSync(f, 'utf8').trim(); if (/^[0-9a-f]{32}$/.test(t)) return t; } catch {}
  const t = crypto.randomBytes(16).toString('hex');
  fss.writeFileSync(f, t, { mode: 0o600 });
  return t;
})();
const DIST = path.join(APP_DIR, 'web', 'dist');
const STARTED_AT = Date.now();
const ALLOWED_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);

const send = (res, code, data) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
async function body(req) {
  let s = ''; for await (const c of req) { s += c; if (s.length > 2e6) throw new Error('요청이 너무 큽니다'); }
  return s ? JSON.parse(s) : {};
}

const routes = {
  'GET /api/state': async () => ({ settings: publicSettings(), status: status(), inspect: lastInspect(), history: listHistory(), llm: llmState(), server: { startedAt: STARTED_AT, pid: process.pid, port: PORT } }),
  'POST /api/llm/check': async () => { await recheckLlm(); return llmState(); },
  'GET /api/settings': async () => publicSettings(),
  'POST /api/settings': async req => {
    const before = getSettings().projectDir;
    const s = await updateSettings(await body(req));
    flushPendingIfAuto();
    broadcast({ type: 'settings', data: s });
    recheckLlm(); // 연결 방식·환경변수가 바뀌었을 수 있다
    if (s.projectDir !== before) { broadcast({ type: 'docs-changed' }); inspect(); } // 프로젝트가 바뀌면 MCP·스킬도 다시
    return s;
  },
  'POST /api/inspect': async () => inspect(),
  'GET /api/history': async () => listHistory(),
  'DELETE /api/history': async () => { await clearHistory(); broadcast({ type: 'history-cleared' }); return { ok: true }; },
  'GET /api/run': async (req, url) => readRunEvents(url.searchParams.get('id') || ''),
  'POST /api/run': async req => { const b = await body(req); return startRun({ prompt: b.prompt, resume: b.resume }); },
  'POST /api/stop': async () => ({ stopped: await stopRun() }),
  'POST /api/approval': async req => { const b = await body(req); return { ok: answerApproval(b.id, b) }; },
  'GET /api/docs': async () => listDocs(),
  'GET /api/doc': async (req, url) => ({ content: await readDoc(url.searchParams.get('path')) }),
};

/* ---------- SSE: 서버 → 브라우저 이벤트 ---------- */
const clients = new Set();
function broadcast(ev) { const line = `data: ${JSON.stringify(ev)}\n\n`; for (const res of clients) res.write(line); }
subscribe(broadcast);
onLlmChange(data => broadcast({ type: 'llm', data }));
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000).unref();

async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || !path.extname(rel)) rel = '/index.html';
  const file = path.resolve(DIST, '.' + rel);
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  try {
    let data = await fs.readFile(file);
    if (rel === '/index.html') data = Buffer.from(data.toString('utf8').replace('__TOKEN__', TOKEN));
    const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' }[path.extname(file)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': rel === '/index.html' ? 'no-store' : 'max-age=3600' });
    res.end(data);
  } catch {
    if (rel === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(`<meta name="ccw-token" content="${TOKEN}"><p>화면이 아직 빌드되지 않았습니다. <code>npm run build</code> 후 새로고침하거나, 개발 중이면 <code>npm run dev</code> 화면(5173)을 여세요.</p>`); }
    res.writeHead(404); res.end();
  }
}

const server = http.createServer(async (req, res) => {
  // 다른 사이트가 이 로컬 서버를 부르지 못하게: Host 검사 + 실행별 토큰
  if (!ALLOWED_HOSTS.has(req.headers.host || '')) { res.writeHead(403); return res.end('forbidden host'); }
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url);
  const token = req.headers['x-ccw-token'] || url.searchParams.get('token');
  if (token !== TOKEN) return send(res, 401, { error: '토큰이 맞지 않습니다. 페이지를 새로고침하세요.' });

  if (url.pathname === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ type: 'status', data: status() })}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) return send(res, 404, { error: '없는 API' });
  try { send(res, 200, await handler(req, url)); }
  catch (e) { send(res, 400, { error: e.message }); }
});

server.listen(PORT, HOST, () => {
  console.log(`Claude Code Web: http://${HOST}:${PORT}/`);
  console.log(`프로젝트: ${getSettings().projectDir}`);
  startLlmChecks();
  inspect().then(r => console.log(r.ok ? `Claude 연결됨 (${r.version || '?'})` : `Claude 연결 실패: ${r.error}`));
});
