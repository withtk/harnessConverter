import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { FileEntry, ScanResult } from '@/api/types';
import { useUiStore } from '@/app/uiStore';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';

interface ScanState {
  result: ScanResult | null;
  checked: Set<string>;
  filter: string;
  scanning: boolean;
  /** includeDirs: 건너뛰는 폴더 중 이번에 포함할 것 (AS-IS 기준 상대 경로). 생략하면 직전 스캔 그대로 */
  scan: (includeDirs?: string[]) => Promise<void>;
  setFilter: (q: string) => void;
  setChecked: (rels: string[], on: boolean) => void;
}

export const useScanStore = create<ScanState>()((set, get) => ({
  result: null,
  checked: new Set(),
  filter: '',
  scanning: false,

  scan: async includeDirs => {
    const { cfg, update } = useConfigStore.getState();
    const prev = get().result;
    // 같은 AS-IS 를 다시 스캔하면 직전에 포함한 폴더를 유지
    const dirs = includeDirs ?? (prev && prev.root === cfg.asis ? prev.includedDirs ?? [] : []);
    set({ scanning: true });
    try {
      const r = await harnessApi.scan(cfg.asis, cfg.exts, cfg.scanDirs, dirs);
      update({ asis: r.root });
      // 학습 모드는 몇 개만 골라 돌리므로 처음엔 아무것도 선택하지 않는다. 코드 작성은 include 조각만 빼고 전체
      const learn = useUiStore.getState().mode === 'learn';
      const fragments = r.files.filter(isFragment).length;
      set({ result: r, checked: learn ? new Set() : new Set(r.files.filter(f => !isFragment(f)).map(f => f.rel)) });
      useUiStore.getState().setMainTab('files');
      const frag = fragments ? ` (include 조각 ${fragments}개${learn ? '' : '는 선택에서 뺐습니다'})` : '';
      toast(`대상 ${r.files.length}개를 찾았습니다${frag}${learn ? ' — 학습할 JSP를 1~5개 고르세요' : ''}`);
    } catch (e) {
      toastError(e);
    }
    set({ scanning: false });
  },

  setFilter: filter => set({ filter }),

  setChecked: (rels, on) => {
    const next = new Set(get().checked);
    rels.forEach(r => (on ? next.add(r) : next.delete(r)));
    set({ checked: next });
  },
}));

/** 다른 JSP 가 include 하는 파일 — 화면이 아니라 조각 */
export const isFragment = (f: FileEntry) => !!f.includedCount;

/** 필터에 맞는 파일 */
export const filterFiles = (s: Pick<ScanState, 'result' | 'filter'>) => {
  const files = s.result?.files ?? [];
  const q = s.filter.trim().toLowerCase();
  return q ? files.filter(f => f.rel.toLowerCase().includes(q)) : files;
};

/** 스캔 순서대로 선택된 파일 */
export const selectedFiles = (s: Pick<ScanState, 'result' | 'checked'>) =>
  (s.result?.files ?? []).map(f => f.rel).filter(r => s.checked.has(r));
