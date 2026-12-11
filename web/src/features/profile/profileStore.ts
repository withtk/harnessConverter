import { useEffect } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { ProfileInfo } from '@/api/types';
import { useUiStore } from '@/app/uiStore';
import { toast, toastError } from '@/lib/notify';
import { toAnalyzeInput, useConfigStore } from '../config/configStore';
import { isJobRunning } from '../job/jobSelectors';
import { useJobStore } from '../job/jobStore';
import { useDocStore } from '../doc/docStore';
import { confirmRun } from '../runConfirm/runConfirmStore';
import { useScanStore } from '../scan/scanStore';

/** 콘솔 .profiles/<AS-IS 폴더 이름>/<이름>-profile.md — AS-IS 분석 결과. AS-IS 폴더 이름으로 찾으므로 경로·TO-BE가 바뀌어도 그대로 쓴다. 파일별 분석마다 서버가 컨텍스트에 넣는다 */
interface ProfileState {
  info: ProfileInfo | null;
  starting: boolean;
  load: () => Promise<void>;
  analyze: () => Promise<void>;
  /** 문서 팝업으로 프로필 보기 */
  openView: () => void;
}

export const useProfileStore = create<ProfileState>()((set, get) => ({
  info: null,
  starting: false,

  load: async () => {
    const { tobe, asis } = useConfigStore.getState().cfg;
    if (!asis.trim()) return set({ info: null });
    try {
      // TO-BE는 예전 위치(TO-BE/.harness/)에 프로필이 있으면 가져오는 데만 쓴다
      const info = await harnessApi.profile(asis, tobe);
      const prev = get().info;
      set({ info });
      // 전공정은 프로필 "8. 진입점 파일"이 파일 목록을 정한다 — 같은 프로필이 새로 생기거나 바뀌면(분석·개정안 승인·되돌리기) 다시 스캔
      const changed = prev?.path === info.path && (prev.exists !== info.exists || prev.updatedAt !== info.updatedAt);
      if (info.kind === 'pre' && changed && useScanStore.getState().result?.root === asis && !useScanStore.getState().scanning) void useScanStore.getState().scan();
      if (info.importedFrom) toast(`예전 프로필을 콘솔로 가져왔습니다: ${info.importedFrom}`);
    } catch (e) {
      set({ info: null });
      toastError(new Error('프로필을 읽지 못했습니다: ' + (e as Error).message));
    }
  },

  analyze: async () => {
    const { cfg } = useConfigStore.getState();
    if (!cfg.asis.trim()) return void useUiStore.getState().openProject();
    if (isJobRunning(useJobStore.getState().job)) return void toast('실행 중인 작업이 끝난 뒤 분석하세요');
    if (!(await confirmRun({ kind: 'analyze', files: [] }))) return;
    set({ starting: true });
    try {
      const j = await harnessApi.analyze(toAnalyzeInput(cfg));
      useJobStore.getState().attach(j.id);
      useUiStore.getState().openRun();
      toast('전체 구조 분석을 시작했습니다');
    } catch (e) {
      toastError(e);
    }
    set({ starting: false });
    void get().load();
  },

  openView: () => {
    void get().load(); // 열 때마다 최신 상태로 (직접 고쳤을 수 있음)
    useDocStore.getState().open({ type: 'profile' });
  },
}));

// 분석 작업이 끝나면 프로필 상태를 다시 읽는다
useJobStore.subscribe((s, prev) => {
  const was = prev.job?.status === 'running' || prev.job?.status === 'queued';
  if (s.job?.config.kind === 'analyze' && s.job.id === prev.job?.id && was && !isJobRunning(s.job)) {
    void useProfileStore.getState().load();
  }
});

/** 경로 입력이 멈추면 프로필 상태를 다시 읽는다 */
export function useProfileSync() {
  const key = useConfigStore(s => `${s.cfg.asis}\n${s.cfg.tobe}`);
  const [settled] = useDebouncedValue(key, 600);
  useEffect(() => {
    void useProfileStore.getState().load();
  }, [settled]);
}

const fmtTime = (ts?: number) => (ts ? new Date(ts).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' }) : '');

/** 사이드바 요약 줄 */
export function profileSummary(info: ProfileInfo | null, asis: string): { state: string; check: string; hint?: string; ok: boolean | null } {
  if (!asis.trim()) return { state: '–', check: 'AS-IS 경로를 입력하세요', ok: null };
  if (!info) return { state: '읽는 중…', check: '', ok: null };
  if (!info.exists) return { state: '없음', check: '전체 구조를 분석하면 이 프로젝트 구조에 맞춰 파일별로 분석합니다', ok: null };
  const v = info.validation;
  return {
    state: `${(info.text?.length ?? 0).toLocaleString()}자 · ${fmtTime(info.updatedAt)}`,
    check: !v ? '검증 안 함' : v.ok ? `통과 · 근거 경로 ${v.found}개` : `실패 · ${v.errors[0]}`,
    hint: info.asisMatches === false ? `다른 AS-IS로 분석함: ${info.meta?.asis}` : v?.warnings[0],
    ok: v ? v.ok && info.asisMatches !== false : null,
  };
}
