import { Badge, Group, Stack, Text, Tooltip } from '@mantine/core';
import { formatCount, formatTokens } from '@/lib/format';
import { useUiStore } from '@/app/uiStore';
import { jobUsage, usageTotal } from './jobSelectors';
import { useJobRunning, useJobStore } from './jobStore';

/** 헤더: 지금(또는 마지막) 작업의 토큰 사용량. Claude Code stream-json 출력에서 읽으므로 다른 하네스는 표시하지 않는다 */
export function UsageBadge() {
  const job = useJobStore(s => s.job);
  const running = useJobRunning();
  const openRun = useUiStore(s => s.openRun);
  const u = jobUsage(job);
  if (!job || !u) return null;
  const total = usageTotal(u);
  const rows: [string, number][] = [
    ['입력', u.input],
    ['캐시 읽기', u.cacheRead],
    ['캐시 쓰기', u.cacheWrite],
    ['출력', u.output],
  ];
  return (
    <Tooltip
      multiline
      maw={320}
      label={
        <Stack gap={4} py={2}>
          <Text size="sm" fw={700}>{running ? '이번 작업 토큰 (실행 중)' : '마지막 작업 토큰'}</Text>
          {rows.map(([k, v]) => (
            <Group key={k} gap="xs" wrap="nowrap" pl="sm" justify="space-between">
              <Text size="xs">{k}</Text>
              <Text size="xs" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCount(v)}</Text>
            </Group>
          ))}
          <Group gap="xs" wrap="nowrap" pl="sm" justify="space-between">
            <Text size="xs" fw={700}>합계</Text>
            <Text size="xs" fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCount(total)}</Text>
          </Group>
          <Text size="xs">LLM 호출 {u.turns}번{u.costUsd != null ? ` · Claude Code 계산 비용 $${u.costUsd.toFixed(3)}` : ''}</Text>
          <Text size="xs" c="dimmed">
            {running ? '응답이 올 때마다 늘어납니다. 태스크가 끝나면 Claude Code 합계로 맞춥니다.' : '누르면 실행 로그를 엽니다'}
          </Text>
        </Stack>
      }
    >
      <Badge
        component="button"
        type="button"
        onClick={openRun}
        variant="default"
        size="lg"
        tt="none"
        radius="sm"
        visibleFrom="sm"
        style={{ flex: 'none', cursor: 'pointer', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
        aria-label={`토큰 ${formatCount(total)}`}
      >
        {running ? '' : '지난 작업 · '}토큰 {formatTokens(total)}
      </Badge>
    </Tooltip>
  );
}
