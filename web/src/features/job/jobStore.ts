import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import { tokenMissing } from '@/api/client';
import type { CodePhase, JobEvent, JobMeta, LogEntry } from '@/api/types';
import { useUiStore } from '@/app/uiStore';
import { toast, toastError } from '@/lib/notify';
import { toJobInput, useConfigStore } from '../config/configStore';
import { isJobRunning } from './jobSelectors';
import { clearEstimateCache } from '../runConfirm/estimate';
import { confirmRun } from '../runConfirm/runConfirmStore';

export type Connection = 'checking' | 'ok' | 'lost' | 'failed';

/** 로그는 양이 많아 전역 상태에 두지 않고 구독자(LogView)에게 바로 흘려보낸다 */
export type LogSignal = { type: 'line'; tid: string; entry: LogEntry } | { type: 'reset'; tid: string };
const logListeners = new Set<(m: LogSignal) => void>();
export const subscribeLog = (fn: (m: LogSignal) => void) => {
  logListeners.add(fn);
  return () => void logListeners.delete(fn);
};
const emitLog = (m: LogSignal) => logListeners.forEach(fn => fn(m));

interface JobState {
  job: JobMeta | null;
  curTask: string | null;
  connection: Connection;
  connectionError: string;
  /** 작업이 끝날 때마다 증가 — 결과 파일 목록을 다시 읽는 신호 */
  treeVersion: number;
  init: () => Promise<void>;
  attach: (id: string) => void;
  /** 코드 작성: phase(BE/FE)로 files 를 실행. warnings 는 실행 팝업에 보여 줄 주의 사항 */
  start: (files: string[], phase: CodePhase, warnings?: string[]) => Promise<void>;
  stop: () => void;
  retry: () => void;
  selectTask: (tid: string) => void;
}

let es: EventSource | null = null;

export const useJobStore = create<JobState>()((set, get) => {
  const handle = (m: JobEvent) => {
    const { job, curTask } = get();
    switch (m.type) {
      case 'snapshot': {
        set({ job: m.job });
        if (!curTask && m.job.tasks[0]) {
          set({ curTask: m.job.tasks.find(t => t.status === 'running')?.id ?? m.job.tasks[0].id });
        }
        break;
      }
      case 'job': {
        if (!job) return;
        set({ job: { ...job, status: m.status } });
        if (m.status === 'done' || m.status === 'stopped') {
          toast(`작업 ${m.status === 'done' ? '완료' : '중지'}`);
          clearEstimateCache(); // 방금 끝난 기록을 다음 예상에 반영
          set(s => ({ treeVersion: s.treeVersion + 1 }));
        }
        break;
      }
      case 'task': {
        if (!job) return;
        const tasks = job.tasks.map(t => (t.id === m.task.id ? m.task : t));
        set({ job: { ...job, tasks } });
        const cur = tasks.find(t => t.id === curTask);
        // 새로 실행되는 태스크로 따라가되, 보고 있던 태스크가 아직 실행 중이면 그대로
        if (m.task.status === 'running' && cur?.status !== 'running') set({ curTask: m.task.id });
        else if (m.task.id === curTask && m.task.status === 'queued') emitLog({ type: 'reset', tid: m.task.id });
        break;
      }
      case 'log':
        emitLog({ type: 'line', tid: m.tid, entry: { s: m.s, l: m.l } });
        break;
    }
  };

  return {
    job: null,
    curTask: null,
    connection: 'checking',
    connectionError: '',
    treeVersion: 0,

    init: async () => {
      try {
        const list = await harnessApi.listJobs();
        set({ connection: 'ok' });
        if (list.length) get().attach(list[list.length - 1].id);
      } catch (e) {
        set({ connection: 'failed', connectionError: tokenMissing ? '' : (e as Error).message });
        throw e;
      }
    },

    attach: id => {
      es?.close();
      set({ curTask: null });
      es = new EventSource(harnessApi.eventsUrl(id));
      es.onmessage = ev => handle(JSON.parse(ev.data) as JobEvent);
      es.onerror = () => set({ connection: 'lost' });
      es.onopen = () => set({ connection: 'ok' });
    },

    start: async (files, phase, warnings) => {
      if (!useConfigStore.getState().cfg.tobe) return void useUiStore.getState().openProject();
      // 실행 팝업에서 기준 구현·퍼블리싱 화면을 고칠 수 있으니 설정은 확인 뒤에 읽는다
      if (!(await confirmRun({ kind: 'migrate', phase, files, warnings }))) return;
      const { cfg } = useConfigStore.getState();
      try {
        const j = await harnessApi.createJob(toJobInput(cfg, files, phase));
        get().attach(j.id);
        useUiStore.getState().openRun();
        toast(`${phase === 'fe' ? 'FE' : 'BE'} 실행 — 파일 ${files.length}개`);
      } catch (e) {
        toastError(e);
      }
    },

    stop: () => {
      const { job } = get();
      if (job) harnessApi.stopJob(job.id).catch(toastError);
    },

    retry: () => {
      const { job } = get();
      if (job) harnessApi.retryJob(job.id).then(r => toast(`${r.count}개 재시도`)).catch(toastError);
    },

    selectTask: tid => set({ curTask: tid }),
  };
});

export const useJobRunning = () => useJobStore(s => isJobRunning(s.job));
