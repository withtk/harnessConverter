import { useMemo, useState } from 'react';
import { Button, Group, Table, Text, TextInput, UnstyledButton } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { openDoc } from '../doc/docStore';
import { useLearnStore } from '../learn/learnStore';
import { noteDoc } from '../scan/docRefs';
import { useScanStore } from '../scan/scanStore';

interface Row { rel: string; round: string; n: number }

/** 완료 목록: 분석 노트가 있는 JSP를 최근 라운드 순으로. 행을 누르면 그 파일을, "노트"는 분석 노트를 연다 */
export function DonePanel() {
  const status = useLearnStore(s => s.status);
  const closePanel = useUiStore(s => s.closePanel);
  const [q, setQ] = useState('');

  const all = useMemo<Row[]>(
    () => Object.entries(status?.files ?? {}).map(([rel, f]) => ({ rel, round: f.round, n: f.n })).sort((a, b) => b.n - a.n || a.rel.localeCompare(b.rel)),
    [status],
  );
  const rows = all.filter(r => !q.trim() || r.rel.toLowerCase().includes(q.trim().toLowerCase()));
  const open = (rel: string) => {
    useScanStore.getState().setFocus(rel);
    closePanel();
  };

  return (
    <>
      <Group mb="sm" gap="sm">
        <Text size="sm" fw={600}>분석 완료 {all.length}개</Text>
        <TextInput size="xs" placeholder="경로로 찾기" value={q} onChange={e => setQ(e.currentTarget.value)} w={240} />
        <Text size="xs" c="dimmed" ml="auto">행을 누르면 그 파일을 엽니다</Text>
      </Group>
      {rows.length === 0 ? (
        <Text size="sm" c="dimmed" py="xl" ta="center">{q ? '찾는 파일이 없습니다' : '아직 분석한 화면이 없습니다'}</Text>
      ) : (
        <Table.ScrollContainer minWidth={560} mah="65vh">
          <Table striped highlightOnHover stickyHeader fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>JSP</Table.Th>
                <Table.Th w={90}>분석</Table.Th>
                <Table.Th w={110} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map(r => (
                <Table.Tr key={r.rel} style={{ cursor: 'pointer' }} onClick={() => open(r.rel)}>
                  <Table.Td>
                    <UnstyledButton onClick={() => open(r.rel)}><Text size="sm" ff="monospace">{r.rel}</Text></UnstyledButton>
                  </Table.Td>
                  <Table.Td><Text size="xs">{r.round.toUpperCase()}</Text></Table.Td>
                  <Table.Td>
                    <Button size="compact-xs" variant="default" onClick={e => { e.stopPropagation(); openDoc(noteDoc(r.rel, r.round)); }}>노트</Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </>
  );
}
