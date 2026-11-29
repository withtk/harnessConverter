export const formatKB = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export const formatCount = (n: number) => n.toLocaleString();

export const truncate = (s: unknown, n: number) => {
  const str = String(s ?? '');
  return str.length > n ? str.slice(0, n) + '…' : str;
};

/** 시작~종료(없으면 지금) 경과 초 */
export const elapsed = (startedAt?: number | null, endedAt?: number | null, now = Date.now()) =>
  startedAt ? `${(((endedAt || now) - startedAt) / 1000).toFixed(0)}s` : '';

/** 입력칸에서 온 숫자(빈 문자열 포함)를 숫자로 */
export const toNumber = (v: number | string, fallback = 0) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && v !== '' ? n : fallback;
};
