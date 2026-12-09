import type { CodeFileState } from '@/api/types';
import { openDoc } from '../doc/docStore';

/**
 * 파일 하나의 코드 작성 단계
 * - none: BE 전 / be: BE 완료·확인 대기 / confirmed: BE 확인됨·FE 대기 / fe: FE 완료
 * - legacy: 단계를 나누기 전에 한 번에(BE+FE) 이관한 파일
 */
export type CodeStage = 'none' | 'be' | 'confirmed' | 'fe' | 'legacy';

export function codeStage(s?: CodeFileState): CodeStage {
  if (!s) return 'none';
  if (s.fe && (!s.be || s.fe >= s.be)) return 'fe';
  if (s.confirmed) return 'confirmed';
  if (s.be) return 'be';
  return s.legacy ? 'legacy' : 'none';
}

/** FE를 한 뒤에 BE를 다시 실행했으면 FE도 다시 해야 할 수 있다 */
export const feStale = (s?: CodeFileState) => !!(s?.fe && s.be && s.be > s.fe);

export const STAGE_BADGE: Record<Exclude<CodeStage, 'none'>, { label: string; color: string; title: string }> = {
  be: { label: 'BE 완료', color: 'orange', title: 'BE 완료 · 확인 대기 — 인계 문서와 backend를 보고 "BE 확인"을 누르면 FE를 실행할 수 있습니다' },
  confirmed: { label: 'BE 확인', color: 'teal', title: 'BE 확인됨 · FE 대기' },
  fe: { label: 'FE 완료', color: 'green', title: 'BE·FE 모두 완료' },
  legacy: { label: '이관됨', color: 'green', title: '단계를 나누기 전에 한 번에(BE+FE) 이관한 파일' },
};

/** JSP 하나 = 폴더 하나: 분석 노트는 콘솔 .profiles/<AS-IS별>/screens/<JSP 경로>/note-rN.md, BE 인계 문서는 TO-BE/.harness/screens/<JSP 경로>/handoff.md */
const screenPath = (rel: string, name: string) => `.harness/screens/${rel}/${name}`;
export const handoffDoc = (rel: string) => ({ root: 'tobe' as const, path: screenPath(rel, 'handoff.md'), title: `BE 인계: ${rel}` });
export const noteDoc = (rel: string, round: string) => ({ root: 'analysis' as const, path: `screens/${rel}/note-${round}.md`, title: `분석 노트 ${round.toUpperCase()}: ${rel}` });
export const asisDoc = (rel: string) => ({ root: 'asis' as const, path: rel, title: `AS-IS: ${rel}` });
export const openHandoff = (rel: string) => openDoc(handoffDoc(rel));
