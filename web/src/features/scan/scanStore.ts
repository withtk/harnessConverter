import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import { type AsisKind, type FileEntry, type ScanResult } from '@/api/types';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';

interface ScanState {
  result: ScanResult | null;
  /** 분석 현황 표에서 펼친 파일 */
  focus: string | null;
  filter: string;
  scanning: boolean;
  /** 마지막 스캔이 실패한 까닭 (프로젝트 팝업에 보여 준다) */
  error: string;
  /** includeDirs: 건너뛰는 폴더 중 이번에 포함할 것 (AS-IS 기준 상대 경로). 생략하면 직전 스캔 그대로. 성공하면 true */
  scan: (includeDirs?: string[]) => Promise<boolean>;
  setFilter: (q: string) => void;
  setFocus: (rel: string | null) => void;
}

export const useScanStore = create<ScanState>()((set, get) => ({
  result: null,
  focus: null,
  filter: '',
  scanning: false,
  error: '',

  scan: async includeDirs => {
    const { cfg, update } = useConfigStore.getState();
    const prev = get().result;
    // 같은 AS-IS 를 다시 스캔하면 직전에 포함한 폴더를 유지
    const dirs = includeDirs ?? (prev && prev.root === cfg.asis ? prev.includedDirs ?? [] : []);
    set({ scanning: true, error: '' });
    let ok = false;
    try {
      const r = await harnessApi.scan(cfg.asis, '', cfg.scanDirs, dirs) /* 확장자는 종류로 정해진다(후공정 .jsp · 전공정 .java). 분석할 폴더는 서버가 후공정일 때만 쓴다 */;
      update({ asis: r.root, kind: r.kind });
      // 같은 AS-IS 를 다시 스캔하면 펼친 행을 그대로 두고, 다른 AS-IS 면 접는다
      const same = prev?.root === r.root;
      const rels = new Set(r.files.map(f => f.rel));
      const { focus } = get();
      set({ result: r, focus: same && focus && rels.has(focus) ? focus : null });
      // 알릴 것은 문제가 있을 때만: 전공정인데 컨트롤러를 못 찾음
      if (r.kind === 'pre' && !same && !r.files.length) {
        toast(`.java ${r.javaFiles ?? 0}개에서 컨트롤러를 못 찾았습니다. 전체 구조 분석을 하면 프로필 "8. 진입점 파일"로 목록을 만듭니다`);
      }
      ok = true;
    } catch (e) {
      toastError(e);
      set({ error: e instanceof Error ? e.message : String(e) });
    }
    set({ scanning: false });
    return ok;
  },

  setFilter: filter => set({ filter }),

  setFocus: focus => set({ focus }),
}));

/** 후공정: 다른 JSP 가 include 하는 파일 — 화면이 아니라 조각 */
export const isFragment = (f: FileEntry) => !!f.includedCount;
/** 따로 분석할 필요가 보통 없는 파일: 후공정 include 조각. 전공정 목록은 컨트롤러뿐이라 없다 */
export const isSecondary = (f: FileEntry, kind: AsisKind | '') => kind !== 'pre' && isFragment(f);

/** 필터에 맞는 파일 */
export const filterFiles = (s: Pick<ScanState, 'result' | 'filter'>) => {
  const files = s.result?.files ?? [];
  const q = s.filter.trim().toLowerCase();
  return q ? files.filter(f => f.rel.toLowerCase().includes(q)) : files;
};
