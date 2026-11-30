import { create } from 'zustand';
import { storage } from '@/lib/storage';

export type MainTab = 'files' | 'run' | 'out' | 'learn' | 'archive';
export type SettingsTab = 'llm' | 'harness' | 'prompt';
/** 학습: 몇 개만 골라 학습 노트·프로필 개정 / 코드 작성: 쌓인 지식으로 이관 */
export type AppMode = 'learn' | 'code';
/** 코드 작성 단계: BE(backend + 인계 문서) → 사람 확인 → FE(frontend) */
export type CodePhase = 'be' | 'fe';

/** 모드마다 보이는 메인 탭 */
export const MODE_TABS: Record<AppMode, MainTab[]> = {
  learn: ['files', 'run', 'learn', 'archive'],
  code: ['files', 'run', 'out', 'archive'],
};

interface UiState {
  mode: AppMode;
  phase: CodePhase;
  mainTab: MainTab;
  settingsOpened: boolean;
  settingsTab: SettingsTab;
  /** 넓은 화면에서 사이드바 접기 (좁은 화면은 햄버거 버튼으로 따로 연다) */
  navCollapsed: boolean;
  toggleNav: () => void;
  setMode: (m: AppMode) => void;
  setPhase: (p: CodePhase) => void;
  setMainTab: (t: MainTab) => void;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setSettingsTab: (t: SettingsTab) => void;
}

// storage 는 안에서 try/catch — 막힌 브라우저에서도 기본값(코드 작성)으로 동작
const savedMode = storage.get<string>('mode', 'code') === 'learn' ? 'learn' : 'code';

export const useUiStore = create<UiState>()(set => ({
  mode: savedMode,
  phase: storage.get<string>('phase', 'be') === 'fe' ? 'fe' : 'be',
  mainTab: 'files',
  settingsOpened: false,
  settingsTab: 'llm',
  navCollapsed: storage.get<boolean>('navCollapsed', false) === true,
  toggleNav: () => set(s => {
    storage.set('navCollapsed', !s.navCollapsed);
    return { navCollapsed: !s.navCollapsed };
  }),
  setMode: mode => {
    storage.set('mode', mode);
    // 지금 탭이 그 모드에 없으면 대상 파일로
    set(s => ({ mode, mainTab: MODE_TABS[mode].includes(s.mainTab) ? s.mainTab : 'files' }));
  },
  setPhase: phase => {
    storage.set('phase', phase);
    set({ phase });
  },
  setMainTab: mainTab => set(s => ({ mainTab: MODE_TABS[s.mode].includes(mainTab) ? mainTab : s.mainTab })),
  openSettings: tab => set(s => ({ settingsOpened: true, settingsTab: tab ?? s.settingsTab })),
  closeSettings: () => set({ settingsOpened: false }),
  setSettingsTab: settingsTab => set({ settingsTab }),
}));
