import { useEffect, useState } from 'react';
import { ActionIcon, Box, Button, Group, ScrollArea, SegmentedControl, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '@/api/client';
import type { DocFile } from '@/api/types';
import { useApp } from '@/store';

const size = (n: number) => (n < 1024 ? `${n}B` : `${(n / 1024).toFixed(1)}KB`);

export function DocsView() {
  const docsVersion = useApp(s => s.docsVersion);
  const mdDir = useApp(s => s.settings?.mdDir);
  const [root, setRoot] = useState('');
  const [files, setFiles] = useState<DocFile[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'view' | 'raw'>('view');

  const load = () => api<{ root: string; files: DocFile[] }>('GET', '/api/docs').then(r => { setRoot(r.root); setFiles(r.files); setErr(''); }).catch(e => setErr(e.message));
  useEffect(() => { load(); }, [docsVersion, mdDir]);
  useEffect(() => {
    if (!sel) { setContent(''); return; }
    api<{ content: string }>('GET', `/api/doc?path=${encodeURIComponent(sel)}`).then(r => setContent(r.content)).catch(e => setContent(`읽기 실패: ${e.message}`));
  }, [sel, docsVersion]);

  const list = files.filter(f => !q || `${f.title} ${f.path}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Group h="100%" gap={0} align="stretch" wrap="nowrap">
      <Stack w={340} gap={0} style={{ borderRight: '1px solid var(--mantine-color-default-border)', flexShrink: 0 }}>
        <Stack p="sm" gap={6}>
          <Group justify="space-between" wrap="nowrap">
            <Tooltip label={root} multiline maw={400}><Text size="sm" fw={700} truncate>📂 {mdDir}/ <Text span c="dimmed" size="xs">{files.length}개</Text></Text></Tooltip>
            <ActionIcon variant="subtle" color="gray" onClick={load} aria-label="새로고침">↻</ActionIcon>
          </Group>
          <TextInput size="xs" placeholder="제목·파일 이름 검색" value={q} onChange={e => setQ(e.currentTarget.value)} />
          {err && <Text size="xs" c="red">{err}</Text>}
        </Stack>
        <ScrollArea style={{ flex: 1 }} px="xs">
          {list.length === 0 && <Text size="sm" c="dimmed" ta="center" mt="lg" px="md">아직 문서가 없습니다.<br />명령을 실행하면 결과가 여기에 쌓입니다.</Text>}
          {list.map(f => (
            <Box key={f.path} className="history-item" data-active={sel === f.path} onClick={() => setSel(f.path)}>
              <Text size="sm" fw={500} lineClamp={2}>{f.title}</Text>
              <Group gap={6}>
                <Text size="xs" c="dimmed" ff="monospace" truncate style={{ flex: 1 }}>{f.path}</Text>
                <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>{new Date(f.mtime).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {size(f.size)}</Text>
              </Group>
            </Box>
          ))}
        </ScrollArea>
      </Stack>
      <Stack style={{ flex: 1, minWidth: 0 }} gap={0}>
        {sel ? (
          <>
            <Group px="lg" py="xs" justify="space-between" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
              <Text size="sm" ff="monospace" truncate>{mdDir}/{sel}</Text>
              <Group gap="xs">
                <SegmentedControl size="xs" value={mode} onChange={v => setMode(v as 'view' | 'raw')} data={[{ value: 'view', label: '보기' }, { value: 'raw', label: '원문' }]} />
                <Button size="compact-xs" variant="subtle" onClick={() => navigator.clipboard?.writeText(`${root}/${sel}`)}>경로 복사</Button>
              </Group>
            </Group>
            <ScrollArea style={{ flex: 1 }} px="xl" py="md">
              {mode === 'view'
                ? <Box className="md-body" maw={900}><ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown></Box>
                : <pre className="mono-block" style={{ maxHeight: 'none' }}>{content}</pre>}
            </ScrollArea>
          </>
        ) : (
          <Stack align="center" justify="center" h="100%" gap={4}>
            <Text c="dimmed">왼쪽에서 문서를 고르세요</Text>
            <Text size="xs" c="dimmed">{root}</Text>
          </Stack>
        )}
      </Stack>
    </Group>
  );
}
