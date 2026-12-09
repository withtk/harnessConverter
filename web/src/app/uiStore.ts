import { create } from 'zustand';

export type SettingsTab = 'llm' | 'context' | 'harness' | 'prompt';
/** 본문 위에 띄우는 큰 팝업 */
export type Panel = 'rounds' | 'archive' | 'output' | 'done';

interface UiState {
  /** 실행 로그 창 (아래에서 올라오는 창) */
  runOpen: boolean;
  panel: Panel | null;
  projectOpen: boolean;
  settingsOpened: boolean;
  settingsTab: SettingsTab;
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

export const useUiStore = create<UiState>()(set => ({
  runOpen: false,
  panel: null,
  projectOpen: false,
  settingsOpened: false,
  settingsTab: 'llm',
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
