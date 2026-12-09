import { create } from 'zustand';
import { storage } from '@/lib/storage';

/**
 * 작업 단계 — 화면 맨 위 탭 하나로 고른다
 * - analyze: JSP 분석 (분석 노트 → 전체 구조 프로필 개정)
 * - be: 코드 작성 1단계 (backend + BE 인계 문서)
 * - fe: 코드 작성 2단계 (BE 묶음을 삽입한 파일의 frontend)
 */
export type Step = 'analyze' | 'be' | 'fe';
export type SettingsTab = 'llm' | 'context' | 'harness' | 'prompt';
/** 단계 화면 위에 띄우는 큰 팝업 */
export type Panel = 'rounds' | 'archive' | 'output' | 'done';
/** 코드 작성 단계: BE(backend + 인계 문서) → 사람 확인 → FE(frontend) */
export type CodePhase = 'be' | 'fe';

export const STEPS: Step[] = ['analyze', 'be', 'fe'];
export const STEP_LABEL: Record<Step, string> = { analyze: '분석', be: 'BE 작성', fe: 'FE 작성' };
export const STEP_COLOR: Record<Step, string> = { analyze: 'violet', be: 'blue', fe: 'teal' };
/** 코드 작성 단계면 BE/FE, 분석이면 null */
export const stepPhase = (s: Step): CodePhase | null => (s === 'analyze' ? null : s);

interface UiState {
  step: Step;
  /** 실행 로그 창 (아래에서 올라오는 창) */
  runOpen: boolean;
  panel: Panel | null;
  projectOpen: boolean;
  settingsOpened: boolean;
  settingsTab: SettingsTab;
  setStep: (s: Step) => void;
  openRun: () => void;
  closeRun: () => void;
  openPanel: (p: Panel) => void;
  closePanel: () => void;
  openProject: () => void;
  closeProject: () => void;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setSettingsTab: (t: SettingsTab) => void;
}

/** 예전 저장값(mode: learn|code, phase: be|fe)도 읽는다 */
function savedStep(): Step {
  const s = storage.get<string>('step', '');
  if (s === 'analyze' || s === 'be' || s === 'fe') return s;
  if (storage.get<string>('mode', 'code') === 'learn') return 'analyze';
  return storage.get<string>('phase', 'be') === 'fe' ? 'fe' : 'be';
}

export const useUiStore = create<UiState>()(set => ({
  step: savedStep(),
  runOpen: false,
  panel: null,
  projectOpen: false,
  settingsOpened: false,
  settingsTab: 'llm',
  setStep: step => {
    storage.set('step', step);
    set({ step });
  },
  openRun: () => set({ runOpen: true, panel: null }),
  closeRun: () => set({ runOpen: false }),
  openPanel: panel => set({ panel }),
  closePanel: () => set({ panel: null }),
  openProject: () => set({ projectOpen: true }),
  closeProject: () => set({ projectOpen: false }),
  openSettings: tab => set(s => ({ settingsOpened: true, settingsTab: tab ?? s.settingsTab })),
  closeSettings: () => set({ settingsOpened: false }),
  setSettingsTab: settingsTab => set({ settingsTab }),
}));
