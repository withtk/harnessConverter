import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import { KIND_LABEL, type AsisKind, type FileEntry, type ScanResult } from '@/api/types';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';

interface ScanState {
  result: ScanResult | null;
  checked: Set<string>;
  /** 오른쪽 상세에 보여 줄 JSP (체크와 따로) */
  focus: string | null;
  filter: string;
  scanning: boolean;
  /** 마지막 스캔이 실패한 까닭 (프로젝트 팝업에 보여 준다) */
  error: string;
  /** includeDirs: 건너뛰는 폴더 중 이번에 포함할 것 (AS-IS 기준 상대 경로). 생략하면 직전 스캔 그대로. 성공하면 true */
  scan: (includeDirs?: string[]) => Promise<boolean>;
  setFilter: (q: string) => void;
  setChecked: (rels: string[], on: boolean) => void;
  setFocus: (rel: string | null) => void;
}

export const useScanStore = create<ScanState>()((set, get) => ({
  result: null,
  checked: new Set(),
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
      const r = await harnessApi.scan(cfg.asis, cfg.exts, cfg.scanDirs, dirs) /* 분석할 폴더는 서버가 후공정일 때만 쓴다(종류는 서버가 판별) */;
      update({ asis: r.root, kind: r.kind });
      // 같은 AS-IS 를 다시 스캔하면 고른 것·보던 것을 그대로 두고, 다른 AS-IS 면 비운다
      const same = prev?.root === r.root;
      const rels = new Set(r.files.map(f => f.rel));
      const { checked, focus } = get();
      set({
        result: r,
        checked: same ? new Set([...checked].filter(x => rels.has(x))) : new Set(),
        focus: same && focus && rels.has(focus) ? focus : null,
      });
      if (r.needProfile) toast(`전공정 · .java ${r.javaFiles ?? 0}개. ${r.needProfile === 'missing' ? '전체 구조 분석(프로필)을 먼저 하면' : '프로필에 "8. 진입점 파일"이 없습니다. 전체 구조를 다시 분석하면'} 분석할 파일 목록이 나옵니다`);
      else if (!same) {
        const sub = r.kind === 'pre'
          ? (n => (n ? ` (그중 진입점 ${n}개)` : ''))(r.files.filter(isEntry).length)
          : (n => (n ? ` (그중 include 조각 ${n}개)` : ''))(r.files.filter(isFragment).length);
        toast(`${KIND_LABEL[r.kind]} · ${r.exts ?? ''} 파일 ${r.files.length}개를 찾았습니다${sub}`);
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

  setChecked: (rels, on) => {
    const next = new Set(get().checked);
    rels.forEach(r => (on ? next.add(r) : next.delete(r)));
    set({ checked: next });
  },

  setFocus: focus => set({ focus }),
}));

/** 후공정: 다른 JSP 가 include 하는 파일 — 화면이 아니라 조각 */
export const isFragment = (f: FileEntry) => !!f.includedCount;
/** 전공정: 프로필 "8. 진입점 파일"에 있는 소스 */
export const isEntry = (f: FileEntry) => !!f.entry;
/** 따로 분석할 필요가 보통 없는 파일: 후공정은 include 조각, 전공정은 프로필 진입점 목록에 없는 내부 소스 */
export const isSecondary = (f: FileEntry, kind: AsisKind | '', files: FileEntry[]) =>
  kind === 'pre' ? !f.entry && files.some(isEntry) : isFragment(f);

/** 필터에 맞는 파일 */
export const filterFiles = (s: Pick<ScanState, 'result' | 'filter'>) => {
  const files = s.result?.files ?? [];
  const q = s.filter.trim().toLowerCase();
  return q ? files.filter(f => f.rel.toLowerCase().includes(q)) : files;
};

/** 스캔 순서대로 선택된 파일 */
export const selectedFiles = (s: Pick<ScanState, 'result' | 'checked'>) =>
  (s.result?.files ?? []).map(f => f.rel).filter(r => s.checked.has(r));
