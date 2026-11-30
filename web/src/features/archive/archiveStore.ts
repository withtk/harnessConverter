import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { ArchiveView } from '@/api/types';
import { toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';

export type ArchiveTab = 'api' | 'rfc' | 'sql' | 'js';

interface ArchiveState {
  view: ArchiveView | null;
  /** 읽은 AS-IS·TO-BE (바뀌면 다시 읽는다) */
  loadedFor: string;
  loading: boolean;
  building: boolean;
  tab: ArchiveTab;
  query: string;
  /** 펼친 항목 (키: 'api:/pm/x.do' …) */
  opened: string[];
  load: (force?: boolean) => Promise<void>;
  build: () => Promise<void>;
  saveDesc: (key: string, desc: string) => Promise<void>;
  setTab: (t: ArchiveTab) => void;
  setQuery: (q: string) => void;
  setOpened: (o: string[]) => void;
  /** 다른 항목으로 이동: 그 탭으로 가서 검색하고 펼친다 */
  go: (key: string) => void;
}

const cfgKey = () => { const c = useConfigStore.getState().cfg; return `${c.asis}\n${c.tobe}`; };

export const useArchiveStore = create<ArchiveState>()((set, get) => ({
  view: null,
  loadedFor: '',
  loading: false,
  building: false,
  tab: 'api',
  query: '',
  opened: [],
  load: async (force = false) => {
    const { asis, tobe } = useConfigStore.getState().cfg;
    const key = cfgKey();
    if (!asis.trim()) { set({ view: null, loadedFor: key }); return; }
    if (!force && get().loadedFor === key && get().view) return;
    set({ loading: true });
    try {
      set({ view: await harnessApi.archive(asis, tobe), loadedFor: key });
    } catch (e) {
      toastError(e);
    }
    set({ loading: false });
  },
  build: async () => {
    const { asis, tobe } = useConfigStore.getState().cfg;
    set({ building: true });
    try {
      set({ view: await harnessApi.buildArchive(asis, tobe), loadedFor: cfgKey() });
    } catch (e) {
      toastError(e);
    }
    set({ building: false });
  },
  saveDesc: async (key, desc) => {
    const { asis } = useConfigStore.getState().cfg;
    const d = await harnessApi.saveArchiveDesc(asis, key, desc);
    set(s => ({ view: s.view && { ...s.view, desc: d } }));
  },
  setTab: tab => set({ tab }),
  setQuery: query => set({ query }),
  setOpened: opened => set({ opened }),
  go: key => {
    const [kind, ...rest] = key.split(':');
    set({ tab: kind as ArchiveTab, query: rest.join(':'), opened: [key] });
    // 펼친 항목이 화면에 보이게
    requestAnimationFrame(() => document.getElementById(`archive-${key}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  },
}));
