import { useMemo, useState } from 'react';
import { ActionIcon, Box, Button, Group, ScrollArea, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { useApp } from '@/store';
import type { HistoryEntry } from '@/api/types';

const DOT: Record<HistoryEntry['status'], { c: string; t: string }> = {
  running: { c: 'var(--mantine-color-orange-6)', t: '실행 중' },
  done: { c: 'var(--mantine-color-teal-6)', t: '완료' },
  error: { c: 'var(--mantine-color-red-6)', t: '오류' },
  stopped: { c: 'var(--mantine-color-gray-5)', t: '중단' },
};

function when(ts: number) {
  const d = new Date(ts);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
}

export function HistorySidebar() {
  const history = useApp(s => s.history);
  const thread = useApp(s => s.thread);
  const openRun = useApp(s => s.openRun);
  const newChat = useApp(s => s.newChat);
  const clear = useApp(s => s.clearHistory);
  const projectDir = useApp(s => s.settings?.projectDir);
  const [q, setQ] = useState('');
  const [onlyProject, setOnlyProject] = useState(true);

  const list = useMemo(() => history.filter(h => (!onlyProject || h.projectDir === projectDir) && (!q || h.prompt.toLowerCase().includes(q.toLowerCase()))), [history, q, onlyProject, projectDir]);

  return (
    <Stack h="100%" gap={0}>
      <Stack p="sm" gap="xs">
        <Button onClick={newChat} variant="light" fullWidth>＋ 새 대화</Button>
        <TextInput size="xs" placeholder="명령 검색" value={q} onChange={e => setQ(e.currentTarget.value)} />
        <Group justify="space-between">
          <Text size="xs" c="dimmed" style={{ cursor: 'pointer' }} onClick={() => setOnlyProject(v => !v)}>
            {onlyProject ? '이 프로젝트만' : '모든 프로젝트'} · {list.length}건 ⇄
          </Text>
          {history.length > 0 && (
            <Tooltip label="명령 기록과 실행 로그를 모두 지웁니다 (문서는 남습니다)">
              <ActionIcon size="sm" variant="subtle" color="gray" onClick={() => confirm('명령 기록을 모두 지울까요?') && clear()} aria-label="기록 지우기">🗑</ActionIcon>
            </Tooltip>
          )}
        </Group>
      </Stack>
      <ScrollArea style={{ flex: 1 }} px="xs" pb="sm">
        {list.length === 0 && <Text size="sm" c="dimmed" ta="center" mt="lg">아직 실행한 명령이 없습니다</Text>}
        {list.map(h => (
          <Box key={h.id} className="history-item" data-active={thread.includes(h.id)} onClick={() => openRun(h.id)}>
            <Group gap={6} wrap="nowrap" align="flex-start">
              <Tooltip label={DOT[h.status].t}>
                <Box mt={6} w={8} h={8} style={{ borderRadius: 8, flexShrink: 0, background: DOT[h.status].c }} className={h.status === 'running' ? 'pulse' : undefined} />
              </Tooltip>
              <Box miw={0} style={{ flex: 1 }}>
                <Text size="sm" lineClamp={2} fw={500}>{h.resumedFrom ? '↳ ' : ''}{h.prompt}</Text>
                <Group gap={6}>
                  <Text size="xs" c="dimmed">{when(h.startedAt)}</Text>
                  {h.costUsd != null && <Text size="xs" c="dimmed">${h.costUsd.toFixed(3)}</Text>}
                  {h.durationMs != null && <Text size="xs" c="dimmed">{Math.round(h.durationMs / 1000)}초</Text>}
                  {h.mdFile && <Text size="xs" c="orange">MD</Text>}
                </Group>
              </Box>
            </Group>
          </Box>
        ))}
      </ScrollArea>
    </Stack>
  );
}
