import { create } from 'zustand';
import type { CodePhase, JobKind } from '@/api/types';

/** 실행 확인 팝업에 보여 줄 "이번에 할 일" */
export interface RunPlan {
  kind: JobKind;
  /** 코드 작성 단계 */
  phase?: CodePhase;
  /** 대상 JSP (분석은 비움) */
  files: string[];
  /** 학습: 마지막 종합 태스크 포함 / 종합만 다시 실행이면 files 없이 true */
  merge?: boolean;
  /** 종합만 다시 실행할 라운드 */
  round?: string;
  /** 실행 전에 알려 줄 주의 사항 (선택에서 뺀 파일, 권장 개수 초과 등) */
  warnings?: string[];
}

interface RunConfirmState {
  plan: RunPlan | null;
  resolve: ((ok: boolean) => void) | null;
  ask: (plan: RunPlan) => Promise<boolean>;
  answer: (ok: boolean) => void;
}

export const useRunConfirmStore = create<RunConfirmState>()((set, get) => ({
  plan: null,
  resolve: null,
  ask: plan => new Promise<boolean>(resolve => {
    get().resolve?.(false); // 이미 떠 있던 확인은 취소로
    set({ plan, resolve });
  }),
  answer: ok => {
    get().resolve?.(ok);
    set({ plan: null, resolve: null });
  },
}));

/** 실행 전에 설정·대상·예상 시간을 보여 주고 사람의 "실행"을 기다린다 */
export const confirmRun = (plan: RunPlan) => useRunConfirmStore.getState().ask(plan);
