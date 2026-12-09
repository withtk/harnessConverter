import type { JobMeta, TaskStatus, TokenUsage } from '@/api/types';

export const isJobRunning = (job: JobMeta | null) => !!job && (job.status === 'running' || job.status === 'queued');

export function jobCounts(job: JobMeta) {
  const c = (s: TaskStatus) => job.tasks.filter(t => t.status === s).length;
  const total = job.tasks.length;
  const remaining = c('queued') + c('running');
  return {
    total,
    done: c('done'),
    failed: c('failed') + c('verify-failed'),
    stopped: c('stopped'),
    remaining,
    finished: total - remaining,
  };
}

/** 작업 배지 색: 실행 중이면 노랑, 끝났는데 실패가 있으면 빨강 */
export function jobBadgeStatus(job: JobMeta): TaskStatus {
  if (job.status === 'running') return 'running';
  if (job.status === 'done') return jobCounts(job).failed ? 'failed' : 'done';
  return job.status;
}

/** 작업 전체 토큰 사용량 (태스크 합). 사용량을 낸 태스크가 없으면 null */
export function jobUsage(job: JobMeta | null): TokenUsage | null {
  const list = job?.tasks.map(t => t.usage).filter((u): u is TokenUsage => !!u) ?? [];
  if (!list.length) return null;
  const sum: TokenUsage = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, turns: 0 };
  let cost = 0, costed = false;
  for (const u of list) {
    sum.input += u.input; sum.cacheRead += u.cacheRead; sum.cacheWrite += u.cacheWrite; sum.output += u.output; sum.turns += u.turns;
    if (u.costUsd != null) { cost += u.costUsd; costed = true; }
  }
  return costed ? { ...sum, costUsd: cost } : sum;
}

/** 입력(캐시 포함) + 출력 */
export const usageTotal = (u: TokenUsage) => u.input + u.cacheRead + u.cacheWrite + u.output;
