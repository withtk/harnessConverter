import type { JobMeta, TaskStatus } from '@/api/types';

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
