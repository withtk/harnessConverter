// Claude Code 연결 — Agent SDK 로 claude CLI 를 띄워 명령 실행·승인 처리·MCP/스킬 조회
import crypto from 'node:crypto';
import path from 'node:path';
import fss from 'node:fs';
import { execFile } from 'node:child_process';
import { query } from '@anthropic-ai/claude-agent-sdk';
import { getSettings, claudePath, sdkInfo, claudeEnv, addHistory, patchHistory, appendRunEvent } from './store.mjs';
import { docsRoot, saveResultDoc } from './docs.mjs';
import { llmState, noteRetry, noteRateLimit, noteAssistantError, noteHealthyResponse, noteRunEnded } from './llm.mjs';

/* ---------- 브라우저로 이벤트 보내기 (server.mjs 가 SSE 로 연결) ---------- */
const subscribers = new Set();
export const subscribe = fn => { subscribers.add(fn); return () => subscribers.delete(fn); };
const emit = ev => { for (const fn of subscribers) fn(ev); };

const short = (v, n = 4000) => { const s = typeof v === 'string' ? v : JSON.stringify(v, null, 2); return s && s.length > n ? s.slice(0, n) + `\n… (${s.length - n}자 생략)` : s; };

/* ---------- 연결 확인 + MCP·스킬 조회 (프롬프트를 보내지 않으므로 토큰이 들지 않음) ---------- */
let inspectCache = null;
export const lastInspect = () => inspectCache;

function cliVersion(bin) {
  return new Promise(res => execFile(bin, ['--version'], { timeout: 15000, env: claudeEnv() }, (err, out) => res(err ? null : String(out).trim())));
}

async function* idleInput(signal) { await new Promise(r => signal.addEventListener('abort', r)); }

export async function inspect() {
  const s = getSettings();
  const checkedAt = Date.now();
  let bin;
  try { bin = resolveBin(); } catch (e) { return (inspectCache = { ok: false, error: e.message, checkedAt, projectDir: s.projectDir }); }
  const ac = new AbortController();
  let stderr = '';
  try {
    const version = await cliVersion(bin || sdkInfo().bundled);
    const q = query({
      prompt: idleInput(ac.signal),
      options: { cwd: s.projectDir, pathToClaudeCodeExecutable: bin || undefined, env: claudeEnv(), model: s.model || undefined, abortController: ac, stderr: d => { stderr += d; } },
    });
    const init = await withTimeout(q.initializationResult(), 30000, '초기화 응답이 없습니다');
    // MCP 서버는 연결 중(pending)으로 시작한다. 최대 10초 기다린다.
    let mcp = await q.mcpServerStatus();
    for (let i = 0; i < 20 && mcp.some(m => m.status === 'pending'); i++) { await sleep(500); mcp = await q.mcpServerStatus(); }
    q.close();
    const commands = init.commands.map(c => ({ name: c.name, description: c.description, argumentHint: c.argumentHint, builtin: Boolean(c.builtin), source: c.builtin ? 'builtin' : (c.description.match(/\(([^()]+)\)\s*$/)?.[1] || (c.name.includes(':') ? 'plugin' : 'skill')) }));
    inspectCache = {
      ok: true, checkedAt, version, projectDir: s.projectDir,
      account: init.account,
      models: init.models.map(m => ({ value: m.value, displayName: m.displayName, description: m.description })),
      outputStyle: init.output_style,
      agents: (init.agents || []).map(a => ({ name: a.name, description: a.description })),
      skills: commands.filter(c => !c.builtin),
      builtinCommands: commands.filter(c => c.builtin),
      mcp: mcp.map(m => ({ name: m.name, status: m.status, scope: m.scope, source: m.source, transport: m.config?.type || m.transport, error: m.error, serverInfo: m.serverInfo, tools: (m.tools || []).map(t => ({ name: t.name, description: t.description })) })),
    };
  } catch (e) {
    ac.abort();
    inspectCache = { ok: false, checkedAt, projectDir: s.projectDir, error: `${e.message}${stderr ? '\n' + stderr.slice(-1500) : ''}` };
  }
  emit({ type: 'inspect', data: inspectCache });
  return inspectCache;
}

/** 설정의 claude 경로, 없으면 '' (SDK 내장). 둘 다 없으면 이유를 담아 던진다 */
function resolveBin() {
  const bin = claudePath();
  if (bin) {
    if (!fss.existsSync(bin)) throw new Error(`설정의 claude 경로에 파일이 없습니다: ${bin}`);
    if (/\.(cmd|bat|ps1)$/i.test(bin)) throw new Error(`claude 경로는 실행 파일(claude.exe)이어야 합니다: ${bin}\n설정에서 경로를 비우면 SDK 에 들어 있는 Claude Code 를 씁니다.`);
    return bin;
  }
  const sdk = sdkInfo();
  if (!sdk.bundled) throw new Error(`이 컴퓨터(${sdk.platform})용 Claude Code 실행 파일이 SDK 에 없습니다.\nclaudeCodeWeb 폴더에서 npm install 을 다시 하세요. 다른 컴퓨터에서 복사한 node_modules 는 쓸 수 없습니다.\n(또는 설정에서 claude.exe / claude 경로를 지정하세요)`);
  return '';
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

/* ---------- 명령 실행 ---------- */
const wroteDoc = new Set();         // 문서 폴더에 md 를 직접 쓴 실행 id
let current = null;                 // { id, q, ac, startedAt, sessionId, currentTool, prompt }
const pending = new Map();          // approvalId -> { runId, toolName, input, resolve, createdAt }

/** 실행 단계: approval(승인 대기) > compacting(대화 압축) > retrying(API 재시도) > tool(도구 실행) > thinking(응답 생성) */
function phaseOf(c) {
  if ([...pending.values()].some(p => p.runId === c.id)) return 'approval';
  if (c.compacting) return 'compacting';
  if (llmState().retry) return 'retrying';
  if (c.currentTool) return 'tool';
  return 'thinking';
}

export function status() {
  return {
    running: current ? { id: current.id, prompt: current.prompt, startedAt: current.startedAt, sessionId: current.sessionId, currentTool: current.currentTool, model: current.model, phase: phaseOf(current), turns: current.turns, outputTokens: current.outputTokens } : null,
    pending: [...pending.entries()].map(([id, p]) => ({ id, runId: p.runId, toolName: p.toolName, input: p.input, kind: p.kind, createdAt: p.createdAt, reason: p.reason })),
  };
}
const emitStatus = () => emit({ type: 'status', data: status() });

function record(runId, ev) {
  const e = { t: Date.now(), ...ev };
  appendRunEvent(runId, e);
  emit({ type: 'run-event', runId, event: e });
}

function systemAppend() {
  const dir = docsRoot();
  return [
    '# 문서 저장 규칙 (Claude Code Web)',
    `이 세션에서 마크다운 문서(.md: 보고서·정리·계획·분석 등)를 새로 만들 때는 반드시 다음 폴더에 저장하라: ${dir}`,
    '파일 이름은 YYYYMMDD-HHmm-주제.md 형식으로 하고, 첫 줄은 "# 제목" 으로 시작하라.',
    '기존 프로젝트 파일(README.md 등)을 고치라는 요청일 때는 원래 위치의 파일을 고친다.',
  ].join('\n');
}

/** 승인 콜백 — 자동승인이면 바로 허용, 아니면 브라우저에 묻고 답을 기다린다 */
function makeCanUseTool(runId) {
  return async (toolName, input, { signal, suggestions, blockedPath, decisionReason }) => {
    const s = getSettings();
    if (current?.id === runId) { current.currentTool = toolName; emitStatus(); }
    const isQuestion = toolName === 'AskUserQuestion';

    if (isQuestion && s.autoAnswerQuestions) {
      const answers = Object.fromEntries((input.questions || []).map(q => [q.question, q.options?.[0]?.label ?? '']));
      record(runId, { kind: 'approval', toolName, input: short(input), decision: 'allow', by: 'auto', note: '첫 번째 선택지로 자동 답변' });
      return { behavior: 'allow', updatedInput: { ...input, answers } };
    }
    if (!isQuestion && s.autoApprove) {
      record(runId, { kind: 'approval', toolName, input: short(input), decision: 'allow', by: 'auto' });
      return { behavior: 'allow', updatedInput: input };
    }

    const id = crypto.randomUUID();
    record(runId, { kind: 'approval-request', approvalId: id, toolName, input: short(input) });
    const answer = await new Promise(resolve => {
      pending.set(id, { runId, toolName, input, kind: isQuestion ? 'question' : 'permission', reason: decisionReason ? String(decisionReason) : blockedPath ? `허용 폴더 밖 경로: ${blockedPath}` : '', createdAt: Date.now(), resolve, suggestions });
      emitStatus();
      signal.addEventListener('abort', () => resolve({ allow: false, message: '실행이 중단되었습니다' }), { once: true });
    });
    pending.delete(id);
    emitStatus();
    record(runId, { kind: 'approval', approvalId: id, toolName, input: short(input), decision: answer.allow ? 'allow' : 'deny', by: answer.by || 'user', note: answer.always ? '이 세션에서 항상 허용' : answer.message });
    if (!answer.allow) return { behavior: 'deny', message: answer.message || '사용자가 거부했습니다' };
    if (isQuestion) return { behavior: 'allow', updatedInput: { ...input, answers: answer.answers || {} } };
    return { behavior: 'allow', updatedInput: input, ...(answer.always && suggestions?.length ? { updatedPermissions: suggestions } : {}) };
  };
}

/** 브라우저의 답: { allow, always?, message?, answers? } */
export function answerApproval(id, ans) {
  const p = pending.get(id);
  if (!p) return false;
  p.resolve({ allow: Boolean(ans.allow), always: Boolean(ans.always), message: ans.message, answers: ans.answers });
  return true;
}

/** 자동승인을 켜면, 기다리던 승인 질문도 바로 허용한다 */
export function flushPendingIfAuto() {
  const s = getSettings();
  for (const p of pending.values()) {
    if (p.kind === 'permission' && s.autoApprove) p.resolve({ allow: true, by: 'auto' });
  }
}

export function startRun({ prompt, resume }) {
  if (current) throw new Error('이미 실행 중인 명령이 있습니다');
  prompt = String(prompt || '').trim();
  if (!prompt) throw new Error('명령이 비었습니다');
  const s = getSettings();
  const bin = resolveBin();

  const id = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const ac = new AbortController();
  const startedAt = Date.now();
  const entry = { id, prompt, startedAt, status: 'running', projectDir: s.projectDir, resumedFrom: resume || null, sessionId: resume || null };
  addHistory(entry);
  let stderr = '';
  const q = query({
    prompt,
    options: {
      cwd: s.projectDir,
      pathToClaudeCodeExecutable: bin || undefined,
      env: claudeEnv(),
      model: s.model || undefined,
      permissionMode: s.permissionMode,
      allowDangerouslySkipPermissions: s.permissionMode === 'bypassPermissions',
      disallowedTools: s.denyRules,
      canUseTool: makeCanUseTool(id),
      resume: resume || undefined,
      abortController: ac,
      systemPrompt: { type: 'preset', preset: 'claude_code', append: systemAppend() },
      stderr: d => { stderr = (stderr + d).slice(-4000); },
    },
  });
  current = { id, q, ac, startedAt, prompt, sessionId: resume || null, currentTool: null, model: s.model || null, compacting: false, turns: 0, outputTokens: 0 };
  emit({ type: 'history', data: entry });
  record(id, { kind: 'user', text: prompt });
  emitStatus();

  (async () => {
    let final = null;
    try {
      for await (const m of q) {
        handleMessage(id, m);
        if (m.type === 'result') final = m;
      }
    } catch (e) {
      record(id, { kind: 'error', text: ac.signal.aborted ? '사용자가 중단했습니다' : `${e.message}${stderr ? '\n' + stderr : ''}` });
    }
    const patch = { status: ac.signal.aborted ? 'stopped' : final && !final.is_error ? 'done' : 'error', endedAt: Date.now(), sessionId: current?.sessionId || final?.session_id || null };
    if (final) Object.assign(patch, { costUsd: final.total_cost_usd, durationMs: final.duration_ms, numTurns: final.num_turns, resultPreview: short(final.result || '', 300), usage: final.usage });
    // Claude 가 이번에 문서 폴더에 md 를 직접 썼거나 답이 짧으면, 결과 md 는 따로 만들지 않는다
    const wantDoc = final?.subtype === 'success' && getSettings().saveResultMd && !wroteDoc.has(id) && (final.result || '').length >= 200;
    wroteDoc.delete(id);
    if (wantDoc) {
      try { patch.mdFile = await saveResultDoc({ prompt, result: final.result, sessionId: patch.sessionId, costUsd: final.total_cost_usd, startedAt }); record(id, { kind: 'info', text: `결과를 문서로 저장했습니다: ${path.join(getSettings().mdDir, patch.mdFile)}` }); }
      catch (e) { record(id, { kind: 'error', text: `결과 문서 저장 실패: ${e.message}` }); }
    }
    patchHistory(id, patch);
    for (const [pid, p] of pending) if (p.runId === id) { p.resolve({ allow: false }); pending.delete(pid); }
    current = null;
    noteRunEnded();
    emit({ type: 'history', data: { id, ...patch } });
    emit({ type: 'docs-changed' });
    emitStatus();
  })();
  return entry;
}

function handleMessage(runId, m) {
  if (m.type === 'system' && m.subtype === 'init') {
    if (current?.id === runId) { current.sessionId = m.session_id; current.model = m.model; }
    patchHistory(runId, { sessionId: m.session_id, model: m.model });
    record(runId, { kind: 'init', sessionId: m.session_id, model: m.model, permissionMode: m.permissionMode, tools: m.tools?.length, mcp: m.mcp_servers, skills: m.skills?.length, cwd: m.cwd });
    emitStatus();
    return;
  }
  if (m.type === 'system' && m.subtype === 'api_retry') {
    noteRetry(m);
    record(runId, { kind: 'info', text: `API 재시도 ${m.attempt}/${m.max_retries} — ${m.error_status ?? ''} ${m.error} (${Math.round(m.retry_delay_ms / 1000)}초 후)` });
    emitStatus();
    return;
  }
  if (m.type === 'system' && m.subtype === 'status') {
    if (current?.id === runId) { current.compacting = m.status === 'compacting'; emitStatus(); }
    return;
  }
  if (m.type === 'rate_limit_event') { noteRateLimit(m.rate_limit_info); return; }
  if (m.type === 'assistant') {
    if (m.error) noteAssistantError(m.error); else noteHealthyResponse();
    if (current?.id === runId && !m.parent_tool_use_id) {
      current.turns += 1;
      current.outputTokens += m.message?.usage?.output_tokens || 0;
      emitStatus();
    }
    for (const b of m.message?.content || []) {
      if (b.type === 'text' && b.text.trim()) record(runId, { kind: 'text', text: b.text, sub: Boolean(m.parent_tool_use_id) });
      else if (b.type === 'tool_use') {
        record(runId, { kind: 'tool_use', id: b.id, name: b.name, input: short(b.input, 3000), sub: Boolean(m.parent_tool_use_id) });
        const fp = typeof b.input?.file_path === 'string' ? path.resolve(getSettings().projectDir, b.input.file_path) : '';
        if (b.name === 'Write' && /\.md$/i.test(fp) && fp.startsWith(path.resolve(docsRoot()) + path.sep)) wroteDoc.add(runId);
      }
    }
    return;
  }
  if (m.type === 'user') {
    const content = Array.isArray(m.message?.content) ? m.message.content : [];
    for (const b of content) {
      if (b.type !== 'tool_result') continue;
      const text = Array.isArray(b.content) ? b.content.map(c => c.type === 'text' ? c.text : `[${c.type}]`).join('\n') : b.content;
      record(runId, { kind: 'tool_result', toolUseId: b.tool_use_id, isError: Boolean(b.is_error), text: short(text, 3000), sub: Boolean(m.parent_tool_use_id) });
    }
    if (current?.id === runId) { current.currentTool = null; emitStatus(); }
    return;
  }
  if (m.type === 'result') {
    record(runId, { kind: 'result', subtype: m.subtype, isError: m.is_error, text: m.result || (m.errors || []).join('\n'), costUsd: m.total_cost_usd, durationMs: m.duration_ms, numTurns: m.num_turns, usage: m.usage });
  }
}

export async function stopRun() {
  if (!current) return false;
  const c = current;
  try { await withTimeout(c.q.interrupt(), 3000, 'timeout'); } catch {}
  c.ac.abort();
  return true;
}
