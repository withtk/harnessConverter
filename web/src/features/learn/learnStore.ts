import { useEffect } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { LearnRound, LearnStatus, RoundStatus } from '@/api/types';
import { useUiStore } from '@/app/uiStore';
import { toast, toastError } from '@/lib/notify';
import { toLearnInput, toMergeInput, useConfigStore } from '../config/configStore';
import { isJobRunning } from '../job/jobSelectors';
import { useJobStore } from '../job/jobStore';
import { useProfileStore } from '../profile/profileStore';
import { confirmRun } from '../runConfirm/runConfirmStore';

/** 한 라운드 권장·상한 파일 수 (설계서 §10) */
export const LEARN_RECOMMENDED = 5;
export const LEARN_MAX = 10;

export const ROUND_LABEL: Record<RoundStatus, string> = {
  running: '실행 중',
  pending: '승인 대기',
  approved: '승인됨',
  discarded: '버림',
  'merge-failed': '종합 실패',
  failed: '실패',
};
export const ROUND_COLOR: Record<RoundStatus, string> = {
  running: 'yellow',
  pending: 'violet',
  approved: 'green',
  discarded: 'gray',
  'merge-failed': 'orange',
  failed: 'red',
};

interface LearnState {
  rounds: LearnRound[];
  status: LearnStatus | null;
  loading: boolean;
  starting: boolean;
  /** 라운드 팝업이 다시 읽을 신호 */
  version: number;
  load: () => Promise<void>;
  start: (files: string[], warnings?: string[]) => Promise<void>;
  approve: (id: string, text?: string) => Promise<boolean>;
  discard: (id: string) => Promise<void>;
  remerge: (id: string) => Promise<boolean>;
  /** 코드 작성: BE 확인 / 확인 취소 */
  confirmBe: (files: string[], on: boolean) => Promise<void>;
}

export const useLearnStore = create<LearnState>()((set, get) => ({
  rounds: [],
  status: null,
  loading: false,
  starting: false,
  version: 0,

  load: async () => {
    const { tobe, asis } = useConfigStore.getState().cfg;
    if (!asis.trim()) return set({ rounds: [], status: null });
    set({ loading: true });
    try {
      // 상태가 먼저: 예전에 TO-BE에 둔 분석을 AS-IS로 옮기는 일을 서버가 이때 한다
      const status = await harnessApi.learnStatus(tobe, asis);
      const rounds = await harnessApi.rounds(asis, tobe);
      set(s => ({ rounds, status, version: s.version + 1 }));
    } catch {
      set({ rounds: [], status: null }); // AS-IS 가 아직 없을 수 있음
    }
    set({ loading: false });
  },

  start: async (files, warnings) => {
    if (!useConfigStore.getState().cfg.asis) return void useUiStore.getState().openProject();
    if (files.length > LEARN_MAX) return void toast(`분석은 한 번에 ${LEARN_MAX}개까지 고를 수 있습니다`);
    if (!(await confirmRun({ kind: 'learn', files, merge: true, warnings }))) return;
    const { cfg } = useConfigStore.getState();
    set({ starting: true });
    try {
      const j = await harnessApi.learn(toLearnInput(cfg, files));
      useJobStore.getState().attach(j.id);
      useUiStore.getState().openRun();
      toast(`분석 ${j.config.round?.toUpperCase() ?? ''} 시작 — JSP ${files.length}개 + 종합`);
    } catch (e) {
      toastError(e);
    }
    set({ starting: false });
    void get().load();
  },

  approve: async (id, text) => {
    const { tobe, asis } = useConfigStore.getState().cfg;
    try {
      const r = await harnessApi.approveRound(id, tobe, asis, text);
      toast(`${id.toUpperCase()} 승인 — 프로필을 바꿨습니다${r.historyPath ? ` (이전 것: ${r.historyPath})` : ''}`);
      void useProfileStore.getState().load();
      await get().load();
      return true;
    } catch (e) {
      toastError(e);
      return false;
    }
  },

  discard: async id => {
    try {
      await harnessApi.discardRound(id, useConfigStore.getState().cfg.asis);
      toast(`${id.toUpperCase()}를 버렸습니다 — 분석 노트는 남아 코드 작성 때 쓰입니다`);
      await get().load();
    } catch (e) {
      toastError(e);
    }
  },

  remerge: async id => {
    if (isJobRunning(useJobStore.getState().job)) { toast('실행 중인 작업이 끝난 뒤 실행하세요'); return false; }
    if (!(await confirmRun({ kind: 'learn', files: [], merge: true, round: id }))) return false;
    try {
      const j = await harnessApi.remerge(id, toMergeInput(useConfigStore.getState().cfg));
      useJobStore.getState().attach(j.id);
      useUiStore.getState().openRun();
      toast(`${id.toUpperCase()} 종합만 다시 실행합니다`);
      void get().load();
      return true;
    } catch (e) {
      toastError(e);
      return false;
    }
  },

  confirmBe: async (files, on) => {
    try {
      const r = await harnessApi.confirmBe(useConfigStore.getState().cfg.tobe, files, on);
      toast(on ? `${r.changed}개를 BE 확인했습니다 — FE를 실행할 수 있습니다` : `${r.changed}개의 BE 확인을 취소했습니다`);
      await get().load();
    } catch (e) {
      toastError(e);
    }
  },
}));

// 학습·이관 작업이 끝나거나 학습 태스크 하나가 끝나면 라운드·파일 상태를 다시 읽는다
useJobStore.subscribe((s, prev) => {
  const j = s.job;
  if (!j || j.id !== prev.job?.id || j.config.kind === 'analyze') return;
  const was = prev.job.status === 'running' || prev.job.status === 'queued';
  const taskEnded = (j.config.kind === 'learn' || j.config.kind === 'migrate') && j.tasks.some((t, i) => t.status !== prev.job!.tasks[i]?.status && t.status !== 'running' && t.status !== 'queued');
  if ((was && !isJobRunning(j)) || taskEnded) void useLearnStore.getState().load();
});

/** 경로 입력이 멈추면 다시 읽는다 */
export function useLearnSync() {
  const key = useConfigStore(s => `${s.cfg.asis}\n${s.cfg.tobe}`);
  const [settled] = useDebouncedValue(key, 600);
  useEffect(() => {
    void useLearnStore.getState().load();
  }, [settled]);
}

const fmt = (ts?: number) => (ts ? new Date(ts).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
/** 목록 한 줄: R2 · 3개 · 승인 대기 · 11/29 14:20 */
export const roundLine = (r: LearnRound) => `${r.id.toUpperCase()} · ${r.files.length}개 · ${ROUND_LABEL[r.status]} · ${fmt(r.createdAt)}`;
