export const formatKB = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export const formatCount = (n: number) => n.toLocaleString();

/** 토큰 수를 짧게: 950 · 12.3k · 1.24M */
export const formatTokens = (n: number) => (n < 1000 ? String(n) : n < 1e6 ? `${(n / 1000).toFixed(n < 1e4 ? 1 : 0)}k` : `${(n / 1e6).toFixed(2)}M`);

export const truncate = (s: unknown, n: number) => {
  const str = String(s ?? '');
  return str.length > n ? str.slice(0, n) + '…' : str;
};

/** 짧은 소요 시간: 45s / 3m 07s / 1h 02m 07s */
export const formatSpan = (ms: number) => {
  const t = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  if (h) return `${h}h ${two(m)}m ${two(s)}s`;
  if (m) return `${m}m ${two(s)}s`;
  return `${s}s`;
};

/** 시작~종료(없으면 지금) 경과 시간 */
export const elapsed = (startedAt?: number | null, endedAt?: number | null, now = Date.now()) =>
  startedAt ? formatSpan((endedAt || now) - startedAt) : '';

/** 입력칸에서 온 숫자(빈 문자열 포함)를 숫자로 */
export const toNumber = (v: number | string, fallback = 0) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && v !== '' ? n : fallback;
};
