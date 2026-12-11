import { harnessApi } from '@/api/endpoints';
import { storage } from '@/lib/storage';

/** 프로젝트 팝업에서 예전에 열었던 경로 — 콘솔(.profiles/recent.json)에 최근 것부터. 어느 브라우저로 열어도 같다 */
export type RecentKind = 'asis' | 'tobe';
export type RecentPaths = Record<RecentKind, string[]>;

export const EMPTY_RECENT: RecentPaths = { asis: [], tobe: [] };

/** 끝의 / 는 같은 경로로 본다 */
export const samePath = (a: string, b: string) => a.trim().replace(/[\\/]+$/, '') === b.trim().replace(/[\\/]+$/, '');

// 예전엔 이 브라우저(localStorage 'jspharness.recentPaths')에만 있었다 — 처음 한 번 콘솔로 옮기고 지운다
const OLD_KEY = 'recentPaths';
async function migrateLocal() {
  const old = storage.get<Partial<RecentPaths> | null>(OLD_KEY, null);
  if (!old) return;
  for (const kind of ['asis', 'tobe'] as const) {
    const list = Array.isArray(old[kind]) ? old[kind]!.filter(p => typeof p === 'string' && p.trim()) : [];
    // 최근 것이 맨 앞에 오도록 오래된 것부터 넣는다
    if (list.length) await harnessApi.rememberRecent(kind, [...list].reverse());
  }
  try { localStorage.removeItem('jspharness.' + OLD_KEY); } catch { /* 무시 */ }
}

export async function loadRecent(): Promise<RecentPaths> {
  await migrateLocal().catch(() => {});
  return harnessApi.recent();
}

/** 앞에 넣고 같은 경로는 하나만. 여러 개면 뒤의 것이 맨 앞에 온다 */
export const rememberPaths = (kind: RecentKind, ...paths: string[]) =>
  harnessApi.rememberRecent(kind, paths.map(p => p.trim()).filter(Boolean));

export const forgetPath = (kind: RecentKind, path: string) => harnessApi.forgetRecent(kind, path);

/** 칩에 보일 짧은 이름: 마지막 두 폴더 (/Users/me/work/shop/tobe → …/shop/tobe) */
export function tailPath(p: string) {
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean);
  return parts.length <= 2 ? p : `…/${parts.slice(-2).join('/')}`;
}
