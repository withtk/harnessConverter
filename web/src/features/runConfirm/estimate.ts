import { useEffect, useState } from 'react';
import { harnessApi } from '@/api/endpoints';
import type { EstimateResult, EstimateStat, JobKind, JobMeta } from '@/api/types';

/** 사람이 읽는 시간: 45초 / 약 3분 / 약 1시간 20분 */
export function formatDuration(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}초`;
  const m = Math.round(s / 60);
  if (m < 60) return `약 ${m}분`;
  return `약 ${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;
}

/** 경과 시간 시계: 3:07 / 1:02:07 */
export function formatClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return hh ? `${hh}:${two(mm)}:${two(ss)}` : `${mm}:${two(ss)}`;
}

export interface EstimateQuery { kind: JobKind; phase?: string; command: string; llm: string }

// 같은 조건이면 다시 묻지 않는다 (작업이 끝나면 비워서 새 기록을 반영)
const cache = new Map<string, Promise<EstimateResult>>();
export const clearEstimateCache = () => cache.clear();
const keyOf = (q: EstimateQuery) => [q.kind, q.phase ?? '', q.command, q.llm].join('\n');

export function useEstimate(q: EstimateQuery | null) {
  const key = q ? keyOf(q) : '';
  const [state, setState] = useState<{ key: string; data: EstimateResult | null; error: boolean }>({ key: '', data: null, error: false });
  useEffect(() => {
    if (!q) return;
    let alive = true;
    if (!cache.has(key)) cache.set(key, harnessApi.estimate(q));
    cache.get(key)!.then(
      data => alive && setState({ key, data, error: false }),
      () => { cache.delete(key); if (alive) setState({ key, data: null, error: true }); },
    );
    return () => { alive = false; };
  }, [key]);
  const ready = state.key === key;
  return { data: ready ? state.data : null, loading: !!q && !ready, error: ready && state.error };
}

/** 예상 총 시간. 파일 태스크는 동시 실행 수만큼 묶여 돈다 → ceil(n / c) 번 × 한 번 시간 */
export function planTotal(est: EstimateResult | null, files: number, concurrency: number, withMerge: boolean) {
  if (!est) return null;
  const waves = Math.ceil(files / Math.max(1, concurrency));
  const parts: { stat: EstimateStat | null | undefined; times: number }[] = [];
  if (files) parts.push({ stat: est.file, times: waves });
  if (withMerge) parts.push({ stat: est.merge, times: 1 });
  if (!parts.length || parts.some(p => !p.stat)) return null;
  const sum = (k: 'medianMs' | 'minMs' | 'maxMs') => parts.reduce((a, p) => a + p.stat![k] * p.times, 0);
  const n = Math.min(...parts.map(p => p.stat!.n));
  const basis = parts.map(p => p.stat!.basis).includes('같은 하네스') ? '같은 하네스' : '같은 하네스·LLM';
  return { medianMs: sum('medianMs'), minMs: sum('minMs'), maxMs: sum('maxMs'), n, basis };
}

/** 실행 중 남은 시간: 끝난 파일 태스크의 평균(없으면 지난 기록 중간값)으로 남은 몫을 계산 */
export function jobRemaining(job: JobMeta, est: EstimateResult | null, now: number) {
  const c = Math.max(1, job.config.concurrency || 1);
  const files = job.tasks.filter(t => t.role !== 'merge');
  const merge = job.tasks.find(t => t.role === 'merge');
  const finished = files.filter(t => t.startedAt && t.endedAt && t.status !== 'stopped');
  const per = finished.length
    ? finished.reduce((a, t) => a + (t.endedAt! - t.startedAt!), 0) / finished.length
    : est?.file?.medianMs ?? null;
  const queued = files.filter(t => t.status === 'queued').length;
  const running = files.filter(t => t.status === 'running');
  let ms = 0;
  if (queued || running.length) {
    if (per == null) return null;
    const runLeft = Math.max(0, ...running.map(t => per - (now - (t.startedAt ?? now))));
    ms += runLeft + Math.ceil(queued / c) * per;
  }
  if (merge && (merge.status === 'queued' || merge.status === 'running')) {
    const m = est?.merge?.medianMs;
    if (m == null) return null;
    ms += merge.status === 'running' ? Math.max(0, m - (now - (merge.startedAt ?? now))) : m;
  }
  return ms;
}
