import { useMemo, useState } from 'react';
import { Badge, Group, SegmentedControl, Table, Text, TextInput, UnstyledButton } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { useLearnStore } from '../learn/learnStore';
import { codeStage, feStale, STAGE_BADGE } from '../scan/codeStage';
import { isFragment, useScanStore } from '../scan/scanStore';

/** 무엇을 마친 목록인지 */
type Kind = 'fe' | 'be' | 'analyze';
const KIND_LABEL: Record<Kind, string> = { fe: 'FE 완료', be: 'BE 완료', analyze: '분석 완료' };

const fmt = (ms?: number) => {
  if (!ms) return '–';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

interface Row { rel: string; analyzed?: string; be?: number; confirmed?: number; fe?: number; at: number; stale: boolean }

/** 완료 목록: 분석·BE·FE 단계를 마친 화면(JSP)을 마친 시각 순으로. 누르면 그 파일을 연다 */
export function DonePanel() {
  const files = useScanStore(s => s.result?.files);
  const status = useLearnStore(s => s.status);
  const closePanel = useUiStore(s => s.closePanel);
  const [kind, setKind] = useState<Kind>('fe');
  const [q, setQ] = useState('');

  const all = useMemo(() => {
    const screens = new Set((files ?? []).filter(f => !isFragment(f)).map(f => f.rel));
    // 스캔 목록에 없어도 기록이 있으면 보여 준다 (폴더 범위를 바꾼 경우)
    const rels = new Set([...screens, ...Object.keys(status?.code ?? {}), ...Object.keys(status?.files ?? {})]);
    const by: Record<Kind, Row[]> = { fe: [], be: [], analyze: [] };
    for (const rel of rels) {
      const c = status?.code?.[rel];
      const st = codeStage(c);
      const learned = status?.files[rel];
      const row = { rel, analyzed: learned?.round, be: c?.be, confirmed: c?.confirmed, fe: c?.fe ?? c?.legacy, stale: feStale(c) };
      if (st === 'fe' || st === 'legacy') by.fe.push({ ...row, at: row.fe ?? 0 });
      if (c?.be || st === 'legacy') by.be.push({ ...row, at: c?.be ?? c?.legacy ?? 0 });
      if (learned) by.analyze.push({ ...row, at: 0 });
    }
    for (const k of ['fe', 'be'] as const) by[k].sort((a, b) => b.at - a.at);
    by.analyze.sort((a, b) => a.rel.localeCompare(b.rel));
    return by;
  }, [files, status]);

  const rows = all[kind].filter(r => !q.trim() || r.rel.toLowerCase().includes(q.trim().toLowerCase()));
  const open = (rel: string) => {
    useScanStore.getState().setFocus(rel);
    closePanel();
  };

  return (
    <>
      <Group mb="sm" gap="sm">
        <SegmentedControl
          size="xs"
          value={kind}
          onChange={v => setKind(v as Kind)}
          data={(Object.keys(KIND_LABEL) as Kind[]).map(k => ({ value: k, label: `${KIND_LABEL[k]} ${all[k].length}` }))}
        />
        <TextInput size="xs" placeholder="경로로 찾기" value={q} onChange={e => setQ(e.currentTarget.value)} w={240} />
        <Text size="xs" c="dimmed" ml="auto">행을 누르면 그 파일을 엽니다</Text>
      </Group>
      {rows.length === 0 ? (
        <Text size="sm" c="dimmed" py="xl" ta="center">{q ? '찾는 파일이 없습니다' : `아직 ${KIND_LABEL[kind]}한 화면이 없습니다`}</Text>
      ) : (
        <Table.ScrollContainer minWidth={640} mah="65vh">
          <Table striped highlightOnHover stickyHeader fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>JSP</Table.Th>
                <Table.Th w={90}>단계</Table.Th>
                <Table.Th w={70}>분석</Table.Th>
                <Table.Th w={140}>BE 완료</Table.Th>
                <Table.Th w={140}>BE 삽입</Table.Th>
                <Table.Th w={140}>FE 완료</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map(r => {
                const st = codeStage(status?.code?.[r.rel]);
                const badge = st === 'none' ? null : STAGE_BADGE[st];
                return (
                  <Table.Tr key={r.rel} style={{ cursor: 'pointer' }} onClick={() => open(r.rel)}>
                    <Table.Td>
                      <UnstyledButton onClick={() => open(r.rel)}><Text size="sm" ff="monospace">{r.rel}</Text></UnstyledButton>
                    </Table.Td>
                    <Table.Td>
                      {badge ? <Badge size="sm" variant="light" color={badge.color} title={badge.title}>{badge.label}</Badge> : <Text size="xs" c="dimmed">–</Text>}
                      {r.stale && <Text size="xs" c="orange" title="FE 이후 BE를 다시 실행했습니다">FE 재실행 필요</Text>}
                    </Table.Td>
                    <Table.Td><Text size="xs">{r.analyzed?.toUpperCase() ?? '–'}</Text></Table.Td>
                    <Table.Td><Text size="xs">{fmt(r.be)}</Text></Table.Td>
                    <Table.Td><Text size="xs">{fmt(r.confirmed)}</Text></Table.Td>
                    <Table.Td><Text size="xs">{fmt(r.fe)}</Text></Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </>
  );
}
