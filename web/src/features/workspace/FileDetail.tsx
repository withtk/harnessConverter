import { type ReactNode } from 'react';
import { Anchor, Badge, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { IconFileSearch, IconPlayerPlay } from '@/components/icons';
import { openDoc } from '../doc/docStore';
import { useJobRunning } from '../job';
import { useLearnStore } from '../learn/learnStore';
import { asisDoc, noteDoc } from '../scan/docRefs';
import { startAnalysis } from '../scan/FilesPanel';
import { useScanStore } from '../scan/scanStore';
import classes from './workspace.module.css';

function Item({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className={classes.item}>
      <Text size="xs" fw={700} c="dimmed" className={classes.itemTitle}>{title}</Text>
      <Group gap="xs" justify="space-between" wrap="nowrap" align="center">
        <Text size="sm" className={classes.itemBody}>{children}</Text>
        {actions && <Group gap={4} wrap="nowrap" style={{ flex: 'none' }}>{actions}</Group>}
      </Group>
    </div>
  );
}

/** 오른쪽: 왼쪽에서 누른 JSP 하나에 관한 것 — 분석 노트(호출 사슬·데이터·API 설계안), AS-IS 원문 */
export function FileDetail() {
  const rel = useScanStore(s => s.focus);
  const file = useScanStore(s => (s.focus ? s.result?.files.find(f => f.rel === s.focus) : undefined));
  const setFocus = useScanStore(s => s.setFocus);
  const status = useLearnStore(s => s.status);
  const running = useJobRunning();

  if (!rel || !file) {
    return (
      <Paper withBorder radius="md" p="lg" className={classes.detailEmpty}>
        <Text size="sm" c="dimmed" ta="center">
          왼쪽에서 JSP를 누르면 그 화면의 분석 노트와 상태가 여기 보입니다.
          <br />분석할 JSP는 체크박스로 고릅니다.
        </Text>
      </Paper>
    );
  }

  const round = status?.files[rel]?.round;
  const fragment = !!file.includedCount;

  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="md">
        <div>
          <Text ff="monospace" fw={700} size="sm" style={{ overflowWrap: 'anywhere' }}>{rel}</Text>
          <Group gap={4} mt={6}>
            {fragment && <Badge size="sm" variant="light" color="gray" tt="none">include 조각</Badge>}
            <Badge size="sm" variant="light" color={round ? 'violet' : 'gray'} tt="none">{round ? `분석됨 ${round.toUpperCase()}` : '미분석'}</Badge>
          </Group>
        </div>

        {fragment && (
          <Item title="이 조각을 include 하는 JSP">
            {file.includedBy!.slice(0, 6).map(p => (
              <Anchor key={p} component="button" size="sm" ff="monospace" display="block" onClick={() => setFocus(p)}>{p}</Anchor>
            ))}
            {file.includedCount! > 6 && <Text size="xs" c="dimmed">외 {file.includedCount! - 6}개</Text>}
            <Text size="xs" c="dimmed" mt={4}>조각은 이 JSP들을 분석할 때 함께 읽습니다.</Text>
          </Item>
        )}

        <Item
          title="분석 노트"
          actions={
            <>
              {round && <Button size="xs" variant="default" onClick={() => openDoc(noteDoc(rel, round))}>노트 보기</Button>}
              <Button size="xs" color="violet" variant="light" leftSection={<IconPlayerPlay size={12} fill="currentColor" />} disabled={running} onClick={() => startAnalysis([rel])}>
                {round ? '다시 분석' : '이 JSP 분석'}
              </Button>
            </>
          }
        >
          {round
            ? `${round.toUpperCase()}에서 분석 — include·서버 호출·SQL/RFC까지의 사슬, 데이터, TO-BE API 설계안(6번). 구현은 이 노트를 받은 LLM이 합니다`
            : '아직 분석하지 않았습니다'}
        </Item>

        <Group gap="xs">
          <Button size="xs" variant="subtle" leftSection={<IconFileSearch size={14} />} onClick={() => openDoc(asisDoc(rel))}>AS-IS 원문 보기</Button>
        </Group>
      </Stack>
    </Paper>
  );
}
