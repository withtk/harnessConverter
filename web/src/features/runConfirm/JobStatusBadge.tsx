import { Badge, Loader, Progress, Stack, Text, Tooltip } from '@mantine/core';
import type { JobMeta } from '@/api/types';
import { useUiStore } from '@/app/uiStore';
import { useNow } from '@/lib/useNow';
import { jobCounts, useJobRunning, useJobStore } from '../job';
import { formatClock, formatDuration, jobRemaining, useEstimate } from './estimate';
import { KIND_COLOR, KIND_LABEL } from './RunConfirmModal';

const jobTitle = (job: JobMeta) => {
  const k = job.config.kind ?? 'migrate';
  if (k === 'learn') return `분석 ${job.config.round?.toUpperCase() ?? ''}`.trim();
  return KIND_LABEL[k];
};

/** 헤더: 진행 중인 작업 이름 · 진행 수 · 경과 · 남은 시간. 누르면 실행 로그 창 */
export function JobStatusBadge() {
  const job = useJobStore(s => s.job);
  const running = useJobRunning();
  const now = useNow(running);
  const openRun = useUiStore(s => s.openRun);
  const kind = job?.config.kind ?? 'migrate';
  // 예전 코드 작성 작업(migrate)은 지금 예상 시간을 내지 않는다
  const { data: est } = useEstimate(running && job && kind !== 'migrate' ? { kind, command: job.config.command, llm: job.config.llm } : null);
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
            <Stack gap={2}>
              <Text size="xs">지금:</Text>
              {current.map(t => (
                <Text key={t.id} size="xs" pl="sm" style={{ overflowWrap: 'anywhere' }}>
                  {t.role === 'merge' ? '종합' : t.file}{t.activity ? ` — ${t.activity}` : ''}
                </Text>
              ))}
            </Stack>
          )}
          {job.config.tobe && kind !== 'analyze' && <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>TO-BE: {job.config.tobe}</Text>}
          <Text size="xs" c="dimmed">누르면 실행 로그를 엽니다</Text>
        </Stack>
      }
    >
      <Badge
        component="button"
        type="button"
        onClick={openRun}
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

/** 헤더: 실행 중인 태스크가 지금 하는 일 (Read …, 생각 중). 여럿이면 로그 창에서 보고 있는 것 */
export function JobActivity() {
  const job = useJobStore(s => s.job);
  const curTask = useJobStore(s => s.curTask);
  const running = useJobRunning();
  if (!running || !job) return null;
  const list = job.tasks.filter(t => t.status === 'running');
  const t = list.find(x => x.id === curTask) ?? list[0];
  if (!t) return null;
  const who = t.role === 'merge' ? '종합' : t.file.split('/').pop();
  return (
    <Text size="xs" c="dimmed" ff="monospace" truncate="end" maw={320} visibleFrom="lg" title={`${t.file}${t.activity ? ` — ${t.activity}` : ''}`}>
      {who}{t.activity ? ` · ${t.activity}` : ' · 준비 중'}
    </Text>
  );
}
