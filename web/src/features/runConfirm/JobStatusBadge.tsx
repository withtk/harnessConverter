import { Badge, Loader, Progress, Stack, Text, Tooltip } from '@mantine/core';
import type { JobMeta } from '@/api/types';
import { useUiStore } from '@/app/uiStore';
import { useNow } from '@/lib/useNow';
import { jobCounts, useJobRunning, useJobStore } from '../job';
import { formatClock, formatDuration, jobRemaining, useEstimate } from './estimate';
import { KIND_COLOR, KIND_LABEL } from './RunConfirmModal';

const jobTitle = (job: JobMeta) => {
  const k = job.config.kind ?? 'migrate';
  if (k === 'learn') return `학습 ${job.config.round?.toUpperCase() ?? ''}`.trim();
  if (k === 'migrate') return `코드 작성 ${job.config.phase === 'fe' ? 'FE' : 'BE'}`;
  return KIND_LABEL[k];
};

/** 헤더: 진행 중인 작업 이름 · 진행 수 · 경과 · 남은 시간. 누르면 실행 탭 */
export function JobStatusBadge() {
  const job = useJobStore(s => s.job);
  const running = useJobRunning();
  const now = useNow(running);
  const setMainTab = useUiStore(s => s.setMainTab);
  const kind = job?.config.kind ?? 'migrate';
  const { data: est } = useEstimate(running && job ? { kind, phase: job.config.phase, command: job.config.command, llm: job.config.llm } : null);
  if (!running || !job) return null;

  const c = jobCounts(job);
  const started = Math.min(...job.tasks.map(t => t.startedAt ?? Infinity));
  const elapsed = Number.isFinite(started) ? now - started : 0;
  const left = jobRemaining(job, est, now);
  const current = job.tasks.filter(t => t.status === 'running');
  const pct = c.total ? Math.round((c.finished / c.total) * 100) : 0;
  const color = KIND_COLOR[kind];
  const leftText = left == null ? '남은 시간 계산 중' : left < 5000 ? '곧 끝남' : `남은 ${formatDuration(left)}`;

  return (
    <Tooltip
      multiline
      maw={380}
      label={
        <Stack gap={4} py={2}>
          <Text size="sm" fw={700}>{jobTitle(job)} 진행 중</Text>
          <Text size="xs">진행 {c.finished}/{c.total} · 경과 {formatClock(elapsed)} · {leftText}</Text>
          {c.failed > 0 && <Text size="xs" c="red.3">실패 {c.failed}개</Text>}
          {current.length > 0 && (
            <Text size="xs" style={{ overflowWrap: 'anywhere' }}>
              지금: {current.map(t => (t.role === 'merge' ? '종합' : t.file)).join(', ')}
            </Text>
          )}
          {job.config.tobe && kind !== 'analyze' && <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>TO-BE: {job.config.tobe}</Text>}
          <Text size="xs" c="dimmed">누르면 실행 탭으로 갑니다</Text>
        </Stack>
      }
    >
      <Badge
        component="button"
        type="button"
        onClick={() => setMainTab('run')}
        color={color}
        variant="light"
        size="lg"
        tt="none"
        radius="sm"
        leftSection={<Loader size={12} color={color} />}
        style={{ flex: 'none', cursor: 'pointer', fontWeight: 600 }}
        aria-label={`${jobTitle(job)} 진행 중, ${c.finished}/${c.total}`}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span>{jobTitle(job)}</span>
          <span>{c.finished}/{c.total}</span>
          <Progress value={pct} color={color} size={6} w={48} radius="xl" aria-hidden />
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatClock(elapsed)}</span>
          <span style={{ opacity: 0.8 }}>{leftText}</span>
        </span>
      </Badge>
    </Tooltip>
  );
}
