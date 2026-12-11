// LLM 연결 상태 — API 서버에 닿는지(주기 점검) + 실행 중 들어오는 재시도·사용 한도·오류 신호
import fs from 'node:fs';
import path from 'node:path';
import { claudeEnv, DATA_DIR } from './store.mjs';

// 사용량(rate limit)은 실행할 때만 오므로, 서버를 다시 켜도 마지막 값을 보여 주도록 저장한다
const LIMIT_FILE = path.join(DATA_DIR, 'rate-limit.json');

const CHECK_EVERY_MS = 60_000;
const ERROR_LABEL = {
  authentication_failed: '인증 실패', oauth_org_not_allowed: '조직 접근 불가', account_on_hold: '계정 정지',
  verification_required: '본인 확인 필요', billing_error: '결제 문제', rate_limit: '사용 한도', overloaded: '서버 과부하',
  invalid_request: '잘못된 요청', model_not_found: '모델 없음', server_error: '서버 오류', unknown: '알 수 없는 오류',
  max_output_tokens: '출력 길이 초과', cloud_credential_error: '클라우드 자격 증명 오류',
};

const state = {
  baseUrl: '',
  reachable: null,   // true | false | null(아직 모름 / 점검 안 함)
  latencyMs: null,
  checkedAt: null,
  checkError: '',
  skipped: '',       // Bedrock·Vertex 처럼 직접 점검하지 않는 경우 사유
  retry: null,       // { attempt, max, delayMs, errorStatus, error, at }
  rateLimit: (() => { try { return JSON.parse(fs.readFileSync(LIMIT_FILE, 'utf8')); } catch { return null; } })(), // SDKRateLimitInfo + at
  lastError: null,   // { code, label, at }
};

let onChange = () => {};
export const onLlmChange = fn => { onChange = fn; };
export const llmState = () => ({ ...state });
const changed = () => onChange(llmState());

/** API 서버에 HEAD 요청 — 어떤 HTTP 응답이든 오면 "닿는다" (요청 내용 없음, 토큰 안 씀) */
export async function checkLlm() {
  const env = claudeEnv();
  if (env.CLAUDE_CODE_USE_BEDROCK === '1' || env.CLAUDE_CODE_USE_VERTEX === '1') {
    Object.assign(state, { skipped: env.CLAUDE_CODE_USE_BEDROCK === '1' ? 'Bedrock' : 'Vertex', reachable: null, baseUrl: '', checkedAt: Date.now() });
    return changed();
  }
  const baseUrl = (env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');
  const t = Date.now();
  try {
    const res = await fetch(baseUrl + '/v1/messages', { method: 'HEAD', signal: AbortSignal.timeout(8000) });
    Object.assign(state, { baseUrl, skipped: '', reachable: true, latencyMs: Date.now() - t, checkedAt: Date.now(), checkError: res.status >= 500 ? `HTTP ${res.status}` : '' });
  } catch (e) {
    Object.assign(state, { baseUrl, skipped: '', reachable: false, latencyMs: null, checkedAt: Date.now(), checkError: e.name === 'TimeoutError' ? '응답 없음 (8초)' : (e.cause?.code || e.message) });
  }
  changed();
}

export function startLlmChecks() {
  checkLlm();
  setInterval(checkLlm, CHECK_EVERY_MS).unref();
}

/* ---------- 실행 중 신호 (claude.mjs 가 SDK 메시지를 넘겨줌) ---------- */
export function noteRetry(m) {
  state.retry = { attempt: m.attempt, max: m.max_retries, delayMs: m.retry_delay_ms, errorStatus: m.error_status, error: ERROR_LABEL[m.error] || m.error, at: Date.now() };
  changed();
}
export function noteRateLimit(info) {
  state.rateLimit = { ...info, at: Date.now() };
  fs.promises.writeFile(LIMIT_FILE, JSON.stringify(state.rateLimit)).catch(() => {});
  changed();
}
export function noteAssistantError(code) { state.lastError = { code, label: ERROR_LABEL[code] || code, at: Date.now() }; changed(); }
/** 응답이 정상으로 오면 재시도·오류 표시를 지운다 */
export function noteHealthyResponse() {
  if (!state.retry && !state.lastError) return;
  state.retry = null; state.lastError = null; changed();
}
export function noteRunEnded() { if (state.retry) { state.retry = null; changed(); } }
/** "다시 점검" — 남아 있던 재시도·오류 표시를 지우고 바로 점검 */
export function recheckLlm() { state.retry = null; state.lastError = null; return checkLlm(); }
