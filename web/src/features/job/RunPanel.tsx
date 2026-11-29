import { Button, Progress, Text } from '@mantine/core';
import { SplitPane, StatusBadge, STATUS_LABEL, Toolbar } from '@/components';
import { isJobRunning, jobBadgeStatus, jobCounts } from './jobSelectors';
import { useJobStore } from './jobStore';
import { TaskList } from './TaskList';
import { LogPanel } from './LogPanel';

export function RunPanel() {
  const job = useJobStore(s => s.job);
  const stop = useJobStore(s => s.stop);
  const retry = useJobStore(s => s.retry);
  const running = isJobRunning(job);
  const c = job && jobCounts(job);

  return (
    <>
      <Toolbar>
        {job && c ? (
          <StatusBadge status={jobBadgeStatus(job)} label={`작업 ${job.id}${job.config.phase ? ` · ${job.config.phase.toUpperCase()}` : ''} · ${STATUS_LABEL[job.status]}`} />
        ) : (
          <StatusBadge status={null} label="작업 없음" />
        )}
        <Progress value={c?.total ? (c.finished / c.total) * 100 : 0} color="green" size="sm" flex={1} miw={120} />
        {c && (
          <Text size="xs" c="dimmed">
            완료 {c.done} · 실패 {c.failed} · 중지 {c.stopped} · 남음 {c.remaining} / {c.total}
          </Text>
        )}
        <Button variant="default" size="xs" disabled={!running} onClick={stop}>중지</Button>
        <Button
          variant="default"
          size="xs"
          disabled={!job || running || !job.tasks.some(t => t.status !== 'done')}
          onClick={retry}
        >
          실패·중지 재시도
        </Button>
      </Toolbar>
      <SplitPane left={<TaskList />} right={<LogPanel />} />
    </>
  );
}
