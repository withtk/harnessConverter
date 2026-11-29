// 서버는 페이지에 심은 실행별 토큰이 없으면 API 를 거부한다
const meta = document.querySelector<HTMLMetaElement>('meta[name="harness-token"]');
export const TOKEN = meta?.content ?? '';
export const tokenMissing = !TOKEN || TOKEN.startsWith('__');

type Method = 'GET' | 'POST' | 'PUT';

export async function request<T>(path: string, body?: unknown, method?: Method, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    signal,
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: { 'X-Token': TOKEN, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json as T;
}

/** EventSource 는 헤더를 못 넣어서 토큰을 쿼리로 보낸다 */
export const eventSourceUrl = (path: string) => `${path}?token=${encodeURIComponent(TOKEN)}`;
