import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Badge, Box, Button, Group, Paper, Stack, Text, Textarea, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useApp, useThreadSession } from '@/store';
import type { RunEvent } from '@/api/types';
import { ApprovalCard, toolSummary } from './ApprovalCard';

type ToolUse = Extract<RunEvent, { kind: 'tool_use' }>;
type ToolResult = Extract<RunEvent, { kind: 'tool_result' }>;

function parseInput(s: string): Record<string, unknown> { try { return JSON.parse(s); } catch { return {}; } }

function ToolCard({ use, result }: { use: ToolUse; result?: ToolResult }) {
  const summary = toolSummary(use.name, parseInput(use.input));
  const color = !result ? 'orange' : result.isError ? 'red' : 'teal';
  return (
    <Paper withBorder p={8} radius="sm" ml={use.sub ? 'xl' : 0}>
      <details>
        <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
          <Group gap={8} wrap="nowrap">
            <Badge size="sm" color={color} variant="light" tt="none" style={{ flexShrink: 0 }} className={!result ? 'pulse' : undefined}>{use.name}</Badge>
            <Text size="xs" ff="monospace" c="dimmed" truncate="end" style={{ flex: 1 }}>{summary || '…'}</Text>
            {result?.isError && <Text size="xs" c="red">오류</Text>}
          </Group>
        </summary>
        <Stack gap={6} mt={8}>
          <Text size="xs" c="dimmed">입력</Text>
          <pre className="mono-block">{use.input}</pre>
          {result && (<><Text size="xs" c="dimmed">결과</Text><pre className="mono-block" style={{ color: result.isError ? 'var(--mantine-color-red-6)' : undefined }}>{result.text || '(빈 결과)'}</pre></>)}
        </Stack>
      </details>
    </Paper>
  );
}

function EventItem({ e, results }: { e: RunEvent; results: Map<string, ToolResult> }) {
  switch (e.kind) {
    case 'user':
      return (
        <Group justify="flex-end">
          <Paper p="sm" radius="lg" maw="80%" bg="var(--mantine-color-orange-light)">
            <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>{e.text}</Text>
          </Paper>
        </Group>
      );
    case 'init':
      return (
        <Text size="xs" c="dimmed">
          세션 {e.sessionId.slice(0, 8)} · {e.model} · 도구 {e.tools ?? '?'}개 · 스킬 {e.skills ?? '?'}개 · MCP {e.mcp?.length ?? 0}개
        </Text>
      );
    case 'text':
      return <Box className="md-body" pl={e.sub ? 'xl' : 0} style={{ opacity: e.sub ? 0.8 : 1 }}><ReactMarkdown remarkPlugins={[remarkGfm]}>{e.text}</ReactMarkdown></Box>;
    case 'tool_use':
      return <ToolCard use={e} result={results.get(e.id)} />;
    case 'tool_result':
      return null; // 도구 카드 안에 함께 보인다
    case 'approval-request':
      return null; // 대기 중인 승인은 아래 카드로
    case 'approval':
      return (
        <Text size="xs" c={e.decision === 'allow' ? 'teal' : 'red'}>
          {e.decision === 'allow' ? '✓' : '✗'} {e.by === 'auto' ? '자동 ' : ''}{e.decision === 'allow' ? '허용' : '거부'}: {e.toolName}{e.note ? ` — ${e.note}` : ''}
        </Text>
      );
    case 'result':
      return (
        <Group gap="xs">
          <Badge size="sm" variant="light" color={e.isError ? 'red' : 'teal'} tt="none">{e.isError ? `실패 (${e.subtype})` : '완료'}</Badge>
          {e.costUsd != null && <Text size="xs" c="dimmed">${e.costUsd.toFixed(4)}</Text>}
          {e.durationMs != null && <Text size="xs" c="dimmed">{(e.durationMs / 1000).toFixed(1)}초</Text>}
          {e.numTurns != null && <Text size="xs" c="dimmed">{e.numTurns}턴</Text>}
          {e.isError && e.text && <Text size="xs" c="red">{e.text}</Text>}
        </Group>
      );
    case 'error':
      return <Alert color="red" p="xs"><Text size="xs" style={{ whiteSpace: 'pre-wrap' }}>{e.text}</Text></Alert>;
    case 'info':
      return <Text size="xs" c="orange">ⓘ {e.text}</Text>;
  }
}

export function ChatView() {
  const thread = useApp(s => s.thread);
  const events = useApp(s => s.events);
  const status = useApp(s => s.status);
  const send = useApp(s => s.send);
  const stop = useApp(s => s.stop);
  const newChat = useApp(s => s.newChat);
  const settings = useApp(s => s.settings);
  const sessionId = useThreadSession();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const all = useMemo(() => thread.flatMap(id => events[id] ?? []), [thread, events]);
  const results = useMemo(() => { const m = new Map<string, ToolResult>(); for (const e of all) if (e.kind === 'tool_result') m.set(e.toolUseId, e); return m; }, [all]);
  const running = Boolean(status.running);
  const pendingHere = status.pending;

  useEffect(() => { const el = scroller.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [all.length, pendingHere.length]);

  const submit = async () => {
    const p = text.trim(); if (!p || running) return;
    setBusy(true);
    try { await send(p); setText(''); stick.current = true; }
    catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
    finally { setBusy(false); }
  };

  return (
    <Stack h="100%" gap={0}>
      <Box ref={scroller} style={{ flex: 1, overflow: 'auto' }} px="lg" py="md"
        onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
        <Stack gap="sm" maw={920} mx="auto">
          {all.length === 0 && (
            <Stack align="center" mt={80} gap={6}>
              <Text size="xl" fw={700}>무엇을 할까요?</Text>
              <Text size="sm" c="dimmed">명령은 <b>{settings?.projectDir}</b> 에서 실행됩니다.</Text>
              <Text size="sm" c="dimmed">만든 문서(.md)는 <b>{settings?.mdDir}/</b> 폴더에 쌓이고 “문서(MD)” 탭에서 볼 수 있습니다.</Text>
            </Stack>
          )}
          {all.map((e, i) => <EventItem key={i} e={e} results={results} />)}
          {pendingHere.map(p => <ApprovalCard key={p.id} p={p} />)}
          {running && thread.includes(status.running!.id) && pendingHere.length === 0 && (
            <Text size="sm" c="dimmed" className="pulse">Claude 가 작업 중… {status.running!.currentTool ? `(${status.running!.currentTool})` : ''}</Text>
          )}
        </Stack>
      </Box>

      <Box px="lg" pb="md" pt="xs" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
        <Stack gap={6} maw={920} mx="auto">
          <Group justify="space-between">
            <Group gap={6}>
              {sessionId
                ? <Tooltip label={sessionId}><Badge size="sm" variant="light" tt="none">이어서: 세션 {sessionId.slice(0, 8)}</Badge></Tooltip>
                : <Badge size="sm" variant="light" color="gray" tt="none">새 세션</Badge>}
              {sessionId && <Button size="compact-xs" variant="subtle" color="gray" onClick={newChat}>새 대화로</Button>}
            </Group>
            <Text size="xs" c="dimmed">Enter 보내기 · Shift+Enter 줄바꿈</Text>
          </Group>
          <Group align="flex-end" gap="xs" wrap="nowrap">
            <Textarea
              style={{ flex: 1 }}
              autosize minRows={2} maxRows={10}
              placeholder={running ? '실행이 끝나면 보낼 수 있습니다' : 'Claude Code 에게 시킬 일을 입력하세요 (/스킬이름 도 됩니다)'}
              value={text}
              onChange={e => setText(e.currentTarget.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
            />
            {running
              ? <Button color="red" variant="light" onClick={() => stop()}>중단</Button>
              : <Button onClick={submit} loading={busy} disabled={!text.trim()}>보내기</Button>}
          </Group>
        </Stack>
      </Box>
    </Stack>
  );
}
