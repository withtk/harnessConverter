import { useMemo } from 'react';
import { Accordion, Anchor, Badge, Code, Group, Stack, Table, Text } from '@mantine/core';
import type { TobeApi } from '@/api/types';
import { openDoc } from '../doc/docStore';
import { useLearnStore } from '../learn/learnStore';
import { asisDoc, noteDoc } from '../scan/docRefs';
import { useScanStore } from '../scan/scanStore';
import classes from '../scan/scan.module.css';

export interface ApiRow extends TobeApi {
  /** 이 API를 설계한 노트의 대상 파일 (JSP 화면 · 컨트롤러) */
  file: string;
  round: string;
}

const METHOD_COLOR: Record<string, string> = { GET: 'teal', POST: 'blue', PUT: 'orange', PATCH: 'orange', DELETE: 'red' };

/** 모든 분석 노트의 TO-BE 설계안 API 목록을 한데 모은다 (경로순) */
export function useApiRows(): ApiRow[] {
  const files = useLearnStore(s => s.status?.files);
  const scanned = useScanStore(s => s.result?.files);
  return useMemo(() => {
    // 지금 스캔한 파일의 노트만 (분석할 폴더 밖·옛 경로의 노트는 빼고)
    const inScan = scanned ? new Set(scanned.map(f => f.rel)) : null;
    const rows: ApiRow[] = [];
    for (const [file, f] of Object.entries(files ?? {})) {
      if (inScan && !inScan.has(file)) continue;
      for (const a of f.digest?.tobe ?? []) rows.push({ ...a, sql: a.sql ?? [], file, round: f.round });
    }
    return rows.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
  }, [files, scanned]);
}

/** 요청·응답 한 칸: DTO 이름 + 필드 표. 노트에 표가 없으면 칸 글만 */
function DtoBlock({ title, text, dto }: { title: string; text: string; dto: ApiRow['reqDto'] }) {
  return (
    <Stack gap={6}>
      <Group gap="xs" wrap="nowrap">
        <Text size="sm" fw={700} w={64} style={{ flex: 'none' }}>{title}</Text>
        <Text size="sm" ff="monospace" c={text ? undefined : 'dimmed'}>{text || '없음'}</Text>
      </Group>
      {dto && dto.fields.length > 0 && (
        <Table withTableBorder verticalSpacing={4} fz="xs" ml={72} maw="calc(100% - 72px)">
          <Table.Thead>
            <Table.Tr>
              <Table.Th w="26%">필드</Table.Th>
              <Table.Th w="16%">타입</Table.Th>
              <Table.Th w={48}>필수</Table.Th>
              <Table.Th>설명 (AS-IS 이름)</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {dto.fields.map((f, i) => (
              <Table.Tr key={i}>
                <Table.Td ff="monospace">{f.field}</Table.Td>
                <Table.Td ff="monospace">{f.type}</Table.Td>
                <Table.Td>{f.required}</Table.Td>
                <Table.Td>{f.desc}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      {text && !dto && <Text size="xs" c="dimmed" ml={72}>노트의 DTO 표에서 이 이름을 찾지 못했습니다</Text>}
    </Stack>
  );
}

/** 쿼리: SQL ID마다 매퍼 위치와 원문 */
function SqlBlock({ sql }: { sql: ApiRow['sql'] }) {
  return (
    <Stack gap={6}>
      <Text size="sm" fw={700}>쿼리</Text>
      {sql.map(q => (
        <Stack key={q.id} gap={4} ml={72}>
          <Group gap="xs" wrap="nowrap">
            <Text size="sm" ff="monospace" fw={600}>{q.id}</Text>
            {q.path && (
              <Anchor size="xs" ff="monospace" onClick={() => openDoc(asisDoc(q.path))} truncate="start">
                {q.path}{q.line ? `:${q.line}` : ''}
              </Anchor>
            )}
          </Group>
          {q.text ? <Code block fz="xs" style={{ maxHeight: 360, overflow: 'auto' }}>{q.text}</Code> : <Text size="xs" c="dimmed">{q.note || '매퍼에서 원문을 찾지 못했습니다'}</Text>}
        </Stack>
      ))}
    </Stack>
  );
}

/** API 탭: 분석이 쌓일수록 늘어나는 TO-BE API 목록. 펼치면 요청 · 응답 · 쿼리(있으면) */
export function ApiPanel() {
  const rows = useApiRows();
  const q = useScanStore(s => s.filter).trim().toLowerCase();
  const shown = q ? rows.filter(r => `${r.method} ${r.path} ${r.name} ${r.source} ${r.file} ${r.req} ${r.res} ${r.sql.map(s => s.id).join(' ')}`.toLowerCase().includes(q)) : rows;

  return (
    <div className={classes.panel}>
      <div className={classes.tableWrap}>
        <Accordion multiple variant="default" chevronPosition="left">
          {shown.map((r, i) => (
            <Accordion.Item key={`${r.file}|${r.method}|${r.path}|${i}`} value={`${i}`}>
              <Accordion.Control>
                <Group gap="sm" wrap="nowrap">
                  <Badge size="sm" variant="light" w={64} color={METHOD_COLOR[r.method] ?? 'gray'} style={{ flex: 'none' }}>{r.method}</Badge>
                  <Text size="sm" ff="monospace" fw={600} truncate="end" miw={0} style={{ flex: '0 1 auto' }} title={r.path}>{r.path}</Text>
                  <Text size="sm" c="dimmed" truncate="end" miw={0} style={{ flex: 1 }}>{r.name}</Text>
                  {r.sql.length > 0 && <Badge size="xs" variant="default" style={{ flex: 'none' }}>SQL {r.sql.length}</Badge>}
                  <Text size="xs" ff="monospace" c="dimmed" style={{ flex: 'none' }} visibleFrom="sm">{r.file.split('/').pop()}</Text>
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap="md" pl={28}>
                  <DtoBlock title="요청" text={r.req} dto={r.reqDto} />
                  <DtoBlock title="응답" text={r.res} dto={r.resDto} />
                  {r.sql.length > 0 && <SqlBlock sql={r.sql} />}
                  <Group gap="lg">
                    {r.source && <Text size="xs" c="dimmed">AS-IS 출처: <Text span ff="monospace" inherit>{r.source}</Text></Text>}
                    <Anchor size="xs" onClick={() => openDoc(noteDoc(r.file, r.round))}>노트 열기 ({r.file.split('/').pop()} · {r.round.toUpperCase()})</Anchor>
                  </Group>
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
        {!shown.length && (
          <Text size="sm" c="dimmed" ta="center" py="xl">
            {rows.length ? '찾는 API가 없습니다' : '아직 API가 없습니다. 분석하면 노트의 TO-BE 설계안 API가 여기에 쌓입니다.'}
          </Text>
        )}
      </div>
    </div>
  );
}
