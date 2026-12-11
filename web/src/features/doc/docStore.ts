import { create } from 'zustand';
import type { DocRef } from '@/api/types';

/** 문서 팝업에 띄우는 한 화면. 팝업 위에 팝업을 만들지 않고, 안에서 다른 문서를 열면 쌓았다가 "← 뒤로" */
export type DocPage =
  | { type: 'doc'; ref: DocRef }
  | { type: 'profile' }
  /** .profiles/ 아래 프로젝트별 프로필 목록 */
  | { type: 'profiles' }
  /** 실행 결과 폴더의 파일 (결과 파일 탭에서 md 를 누를 때) */
  | { type: 'jobfile'; jobId: string; rel: string }
  | { type: 'round'; id: string };

interface DocState {
  stack: DocPage[];
  /** 새로 연다 (쌓인 것 비움) */
  open: (p: DocPage) => void;
  /** 지금 팝업 안에서 다른 문서로 (뒤로 가기 가능) */
  push: (p: DocPage) => void;
  back: () => void;
  close: () => void;
}

export const useDocStore = create<DocState>()(set => ({
  stack: [],
  open: p => set({ stack: [p] }),
  push: p => set(s => ({ stack: [...s.stack, p] })),
  back: () => set(s => ({ stack: s.stack.slice(0, -1) })),
  close: () => set({ stack: [] }),
}));

export const openDoc = (ref: DocRef) => useDocStore.getState().open({ type: 'doc', ref });
/** 팝업이 열려 있으면 그 안에서, 아니면 새로 */
export const showDoc = (ref: DocRef) => {
  const s = useDocStore.getState();
  if (s.stack.length) s.push({ type: 'doc', ref });
  else s.open({ type: 'doc', ref });
};
