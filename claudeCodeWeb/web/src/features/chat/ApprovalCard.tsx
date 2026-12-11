import { useState } from 'react';
import { Badge, Button, Checkbox, Group, Paper, Radio, Stack, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { api } from '@/api/client';
import type { PendingApproval } from '@/api/types';

interface Question { question: string; header?: string; multiSelect?: boolean; options?: { label: string; description?: string }[] }

/** 도구 입력에서 사람이 바로 봐야 할 부분 (명령어·파일 경로 등) */
export function toolSummary(name: string, input: Record<string, unknown>): string {
  const v = (k: string) => (typeof input[k] === 'string' ? (input[k] as string) : '');
  if (name === 'Bash') return v('command');
  if (['Read', 'Write', 'Edit', 'NotebookEdit'].includes(name)) return v('file_path') || v('notebook_path');
  if (name === 'Glob' || name === 'Grep') return v('pattern');
  if (name === 'WebFetch') return v('url');
  if (name === 'WebSearch') return v('query');
  if (name === 'Skill') return v('skill') || v('command');
  if (name === 'Agent' || name === 'Task') return v('description');
  return '';
}

async function answer(body: Record<string, unknown>) {
  try { await api('POST', '/api/approval', body); }
  catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
}

export function ApprovalCard({ p }: { p: PendingApproval }) {
  const [msg, setMsg] = useState('');
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const summary = toolSummary(p.toolName, p.input);

  if (p.kind === 'question') {
    const qs = (p.input.questions as Question[]) || [];
    const send = () => answer({ id: p.id, allow: true, answers: Object.fromEntries(qs.map(q => [q.question, (picked[q.question] || []).join(', ')])) });
    return (
      <Paper withBorder p="md" radius="md" style={{ borderColor: 'var(--mantine-color-blue-5)', borderWidth: 2 }}>
        <Group gap="xs" mb="xs"><Badge color="blue" tt="none">Claude 의 질문</Badge></Group>
        <Stack gap="md">
          {qs.map(q => (
            <Stack key={q.question} gap={6}>
              <Text fw={600} size="sm">{q.header ? `[${q.header}] ` : ''}{q.question}</Text>
              {q.multiSelect ? (
                <Checkbox.Group value={picked[q.question] || []} onChange={v => setPicked(s => ({ ...s, [q.question]: v }))}>
                  <Stack gap={4}>{q.options?.map(o => <Checkbox key={o.label} value={o.label} label={o.label} description={o.description} />)}</Stack>
                </Checkbox.Group>
              ) : (
                <Radio.Group value={picked[q.question]?.[0] ?? ''} onChange={v => setPicked(s => ({ ...s, [q.question]: [v] }))}>
                  <Stack gap={4}>{q.options?.map(o => <Radio key={o.label} value={o.label} label={o.label} description={o.description} />)}</Stack>
                </Radio.Group>
              )}
            </Stack>
          ))}
          <Group>
            <Button size="xs" onClick={send} disabled={qs.some(q => !picked[q.question]?.length)}>답변 보내기</Button>
            <Button size="xs" variant="subtle" color="gray" onClick={() => answer({ id: p.id, allow: false, message: '사용자가 질문에 답하지 않았습니다' })}>건너뛰기</Button>
          </Group>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper withBorder p="md" radius="md" style={{ borderColor: 'var(--mantine-color-orange-5)', borderWidth: 2 }}>
      <Group gap="xs" mb={6}>
        <Badge color="orange" tt="none">승인 필요</Badge>
        <Text fw={700} size="sm">{p.toolName}</Text>
      </Group>
      {p.reason && <Text size="xs" c="dimmed" mb={6}>{p.reason}</Text>}
      {summary && <pre className="mono-block" style={{ maxHeight: 120, marginBottom: 6 }}>{summary}</pre>}
      <details>
        <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--mantine-color-dimmed)' }}>전체 입력 보기</summary>
        <pre className="mono-block">{JSON.stringify(p.input, null, 2)}</pre>
      </details>
      <Group mt="sm" gap="xs">
        <Button size="xs" color="teal" onClick={() => answer({ id: p.id, allow: true })}>허용</Button>
        <Button size="xs" variant="light" color="teal" onClick={() => answer({ id: p.id, allow: true, always: true })}>이 세션에서 항상 허용</Button>
        <TextInput size="xs" placeholder="거부 사유 (선택)" value={msg} onChange={e => setMsg(e.currentTarget.value)} style={{ flex: 1, minWidth: 140 }} />
        <Button size="xs" color="red" variant="light" onClick={() => answer({ id: p.id, allow: false, message: msg || undefined })}>거부</Button>
      </Group>
    </Paper>
  );
}
