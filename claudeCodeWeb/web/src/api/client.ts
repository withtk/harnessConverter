import type { ServerEvent } from './types';

const TOKEN = document.querySelector<HTMLMetaElement>('meta[name="ccw-token"]')?.content ?? '';
export const hasToken = /^[0-9a-f]{32}$/.test(TOKEN);

export async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-CCW-Token': TOKEN },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

/**
 * 서버 이벤트(SSE) 구독.
 * 브라우저의 자동 재연결은 서버가 완전히 꺼졌다 켜지면 멈출 때가 있어, 끊기면 직접 2초마다 다시 붙는다.
 */
export function connectEvents(onEvent: (e: ServerEvent) => void, onConn: (ok: boolean) => void) {
  let es: EventSource | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const open = () => {
    if (closed) return;
    es = new EventSource(`/api/events?token=${TOKEN}`);
    es.onopen = () => onConn(true);
    es.onmessage = m => { try { onEvent(JSON.parse(m.data)); } catch { /* 무시 */ } };
    es.onerror = () => {
      onConn(false);
      es?.close();
      clearTimeout(timer);
      timer = setTimeout(open, 2000);
    };
  };
  open();
  return () => { closed = true; clearTimeout(timer); es?.close(); };
}
