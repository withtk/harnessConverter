import { useMemo } from 'react';
import { Badge, Table, Text } from '@mantine/core';
import { openDoc } from '../doc/docStore';
import { useLearnStore } from '../learn/learnStore';
import { noteDoc } from '../scan/docRefs';
import { useScanStore } from '../scan/scanStore';
import classes from '../scan/scan.module.css';

export interface ApiRow {
  method: string;
  path: string;
  name: string;
  source: string;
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
      for (const a of f.digest?.tobe ?? []) rows.push({ ...a, file, round: f.round });
    }
    return rows.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
  }, [files, scanned]);
}

/** API 탭: 분석이 쌓일수록 늘어나는 TO-BE API 목록. 행을 누르면 그 API를 설계한 노트 */
export function ApiPanel() {
  const rows = useApiRows();
  const q = useScanStore(s => s.filter).trim().toLowerCase();
  const shown = q ? rows.filter(r => `${r.method} ${r.path} ${r.name} ${r.source} ${r.file}`.toLowerCase().includes(q)) : rows;

  return (
    <div className={classes.panel}>
      <div className={classes.tableWrap}>
        <Table stickyHeader highlightOnHover verticalSpacing={8} className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={84}>HTTP</Table.Th>
              <Table.Th w="30%">경로</Table.Th>
              <Table.Th>기능</Table.Th>
              <Table.Th w="22%">AS-IS 출처</Table.Th>
              <Table.Th w="20%">분석한 파일</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {shown.map((r, i) => (
              <Table.Tr key={i} className={classes.rowDone} onClick={() => openDoc(noteDoc(r.file, r.round))} title="노트 열기">
                <Table.Td><Badge size="sm" variant="light" color={METHOD_COLOR[r.method] ?? 'gray'}>{r.method}</Badge></Table.Td>
                <Table.Td><Text size="sm" ff="monospace" fw={600} truncate="end" title={r.path}>{r.path}</Text></Table.Td>
                <Table.Td><Text size="sm" truncate="end" title={r.name}>{r.name || '–'}</Text></Table.Td>
                <Table.Td><Text size="xs" c="dimmed" ff="monospace" truncate="end" title={r.source}>{r.source || '–'}</Text></Table.Td>
                <Table.Td><Text size="xs" ff="monospace" truncate="start" title={r.file}>{r.file.split('/').pop()}</Text></Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        {!shown.length && (
          <Text size="sm" c="dimmed" ta="center" py="xl">
            {rows.length ? '찾는 API가 없습니다' : '아직 API가 없습니다. 분석하면 노트의 TO-BE 설계안 API가 여기에 쌓입니다.'}
          </Text>
        )}
      </div>
    </div>
  );
}
