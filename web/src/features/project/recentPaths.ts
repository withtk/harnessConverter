import { storage } from '@/lib/storage';

/** 프로젝트 팝업에서 예전에 열었던 경로 — 이 브라우저(localStorage 'jspharness.recentPaths')에 최근 것부터 */
export type RecentKind = 'asis' | 'tobe';
export type RecentPaths = Record<RecentKind, string[]>;

const KEY = 'recentPaths';
const MAX = 8;

/** 끝의 / 는 같은 경로로 본다 */
export const samePath = (a: string, b: string) => a.trim().replace(/[\\/]+$/, '') === b.trim().replace(/[\\/]+$/, '');

export function loadRecent(): RecentPaths {
  const r = storage.get<Partial<RecentPaths>>(KEY, {});
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string' && !!p.trim()) : []);
  return { asis: list(r.asis), tobe: list(r.tobe) };
}

/** 앞에 넣고 같은 경로는 하나만. 여러 개면 뒤의 것이 맨 앞에 온다 */
export function rememberPaths(kind: RecentKind, ...paths: string[]): RecentPaths {
  const r = loadRecent();
  let list = r[kind];
  for (const p of paths.map(p => p.trim()).filter(Boolean)) list = [p, ...list.filter(x => !samePath(x, p))];
  const next = { ...r, [kind]: list.slice(0, MAX) };
  storage.set(KEY, next);
  return next;
}

export function forgetPath(kind: RecentKind, path: string): RecentPaths {
  const r = loadRecent();
  const next = { ...r, [kind]: r[kind].filter(x => !samePath(x, path)) };
  storage.set(KEY, next);
  return next;
}

/** 칩에 보일 짧은 이름: 마지막 두 폴더 (/Users/me/work/shop/tobe → …/shop/tobe) */
export function tailPath(p: string) {
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean);
  return parts.length <= 2 ? p : `…/${parts.slice(-2).join('/')}`;
}
