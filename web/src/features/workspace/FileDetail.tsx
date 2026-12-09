import { useEffect, useState, type ReactNode } from 'react';
import { Anchor, Badge, Button, Group, Modal, Paper, Stack, Text, TextInput } from '@mantine/core';
import { STEP_COLOR, useUiStore } from '@/app/uiStore';
import { IconFileSearch, IconPlayerPlay } from '@/components/icons';
import { harnessApi } from '@/api/endpoints';
import type { ScreenHint } from '@/api/types';
import { screenOf, useConfigStore, withScreen } from '../config/configStore';
import { openDoc } from '../doc/docStore';
import { useJobRunning } from '../job';
import { useLearnStore } from '../learn/learnStore';
import { asisDoc, codeStage, handoffDoc, legacyBe, noteDoc, STAGE_BADGE } from '../scan/codeStage';
import { openBundle } from '../bundle/bundleStore';
import { startStep } from '../scan/FilesPanel';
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

/** 퍼블리싱 화면 한 칸 고치기 — 비워 두면 실행할 때 규칙대로 찾는다 */
function ScreenModal({ rel, opened, onClose }: { rel: string; opened: boolean; onClose: () => void }) {
  const map = useConfigStore(s => s.cfg.screenMap);
  const tobe = useConfigStore(s => s.cfg.tobe);
  const asis = useConfigStore(s => s.cfg.asis);
  const update = useConfigStore(s => s.update);
  const [value, setValue] = useState('');
  const [hint, setHint] = useState<ScreenHint | null>(null);
  // 열 때마다 지금 값과 후보(인계 문서 → 분석 노트)를 읽는다
  useEffect(() => {
    if (!opened) return;
    setValue(screenOf(map, rel));
    setHint(null);
    if (asis) harnessApi.screenHints(asis, tobe, [rel]).then(h => setHint(h[rel] ?? null)).catch(() => {});
  }, [opened, rel]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<Text fw={700}>퍼블리싱 화면</Text>}
      size={620}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed" style={{ overflowWrap: 'anywhere' }}><code>{rel}</code> 에 대응하는 TO-BE 화면 파일 (TO-BE 기준 경로)</Text>
        <TextInput
          ff="monospace"
          placeholder="frontend/src/pages/sal-list/ui/SalListPage.tsx — 비우면 실행할 때 찾습니다"
          value={value}
          onChange={e => setValue(e.currentTarget.value)}
          data-autofocus
        />
        {hint && hint.path !== value && (
          <Text size="xs" c="dimmed">
            {hint.from === 'handoff' ? 'BE 인계 문서' : '분석 노트'}에서 찾은 후보: <Anchor size="xs" ff="monospace" onClick={() => setValue(hint.path)}>{hint.path}</Anchor>
          </Text>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>취소</Button>
          <Button onClick={() => { update({ screenMap: withScreen(map, rel, value) }); onClose(); }}>저장</Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/** 오른쪽: 왼쪽에서 누른 JSP 하나에 관한 것 — 분석 노트, BE 인계 문서, 퍼블리싱 화면, 상태 */
export function FileDetail() {
  const rel = useScanStore(s => s.focus);
  const file = useScanStore(s => (s.focus ? s.result?.files.find(f => f.rel === s.focus) : undefined));
  const setFocus = useScanStore(s => s.setFocus);
  const status = useLearnStore(s => s.status);
  const confirmBe = useLearnStore(s => s.confirmBe);
  const step = useUiStore(s => s.step);
  const screen = useConfigStore(s => (rel ? screenOf(s.cfg.screenMap, rel) : ''));
  const running = useJobRunning();
  const [screenOpen, setScreenOpen] = useState(false);

  if (!rel || !file) {
    return (
      <Paper withBorder radius="md" p="lg" className={classes.detailEmpty}>
        <Text size="sm" c="dimmed" ta="center">
          왼쪽에서 JSP를 누르면 그 화면의 분석 노트·BE 인계 문서·상태가 여기 보입니다.
          <br />실행할 JSP는 체크박스로 고릅니다.
        </Text>
      </Paper>
    );
  }

  const round = status?.files[rel]?.round;
  const code = status?.code?.[rel];
  const stage = codeStage(code);
  const fragment = !!file.includedCount;
  const runOne = (label: string, disabled?: boolean) => (
    <Button size="xs" color={STEP_COLOR[step]} variant="light" leftSection={<IconPlayerPlay size={12} fill="currentColor" />} disabled={running || disabled} onClick={() => startStep(step, [rel])}>
      {label}
    </Button>
  );

  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="md">
        <div>
          <Text ff="monospace" fw={700} size="sm" style={{ overflowWrap: 'anywhere' }}>{rel}</Text>
          <Group gap={4} mt={6}>
            {fragment && <Badge size="sm" variant="light" color="gray" tt="none">include 조각</Badge>}
            <Badge size="sm" variant="light" color={round ? 'violet' : 'gray'} tt="none">{round ? `분석됨 ${round.toUpperCase()}` : '미분석'}</Badge>
            <Badge size="sm" variant="light" color={stage === 'none' ? 'gray' : STAGE_BADGE[stage].color} tt="none">{stage === 'none' ? 'BE 전' : STAGE_BADGE[stage].label}</Badge>
          </Group>
        </div>

        {fragment && (
          <Item title="이 조각을 include 하는 JSP">
            {file.includedBy!.slice(0, 6).map(p => (
              <Anchor key={p} component="button" size="sm" ff="monospace" display="block" onClick={() => setFocus(p)}>{p}</Anchor>
            ))}
            {file.includedCount! > 6 && <Text size="xs" c="dimmed">외 {file.includedCount! - 6}개</Text>}
            <Text size="xs" c="dimmed" mt={4}>조각은 이 JSP들을 분석·이관할 때 함께 읽습니다.</Text>
          </Item>
        )}

        <Item
          title="1. 분석 노트"
          actions={
            <>
              {round && <Button size="xs" variant="default" onClick={() => openDoc(noteDoc(rel, round))}>노트 보기</Button>}
              {step === 'analyze' && runOne(round ? '다시 분석' : '이 JSP 분석')}
            </>
          }
        >
          {round ? `${round.toUpperCase()}에서 분석 — include·서버 호출·SQL/RFC까지의 사슬과 TO-BE 설계안` : '아직 분석하지 않았습니다'}
        </Item>

        <Item
          title="2. BE 작성"
          actions={
            <>
              {code?.bundle && <Button size="xs" color="teal" variant={stage === 'be' ? 'filled' : 'light'} onClick={() => openBundle(rel)}>묶음 확인</Button>}
              {stage === 'confirmed' && <Button size="xs" variant="default" onClick={() => openDoc(handoffDoc(rel))}>인계 문서</Button>}
              {/* 묶음 이전 방식으로 TO-BE에 바로 쓴 BE */}
              {legacyBe(code) && stage === 'be' && <Button size="xs" color="teal" variant="light" onClick={() => void confirmBe([rel], true)}>BE 확인</Button>}
              {legacyBe(code) && stage === 'confirmed' && <Button size="xs" variant="subtle" color="gray" onClick={() => void confirmBe([rel], false)}>확인 취소</Button>}
              {step === 'be' && runOne(stage === 'none' ? '이 JSP BE 실행' : 'BE 다시')}
            </>
          }
        >
          {stage === 'none' ? 'backend와 BE 인계 문서를 아직 쓰지 않았습니다'
            : stage === 'be' ? (legacyBe(code) ? '완료 — 인계 문서와 backend를 보고 "BE 확인"을 누르면 FE를 실행할 수 있습니다' : `묶음 ${code?.bundle?.toUpperCase()} 완료 — "묶음 확인"에서 API마다 보고 API ID를 넣은 뒤 TO-BE에 삽입하세요`)
              : stage === 'legacy' ? '단계를 나누기 전에 한 번에 이관했습니다'
                : code?.inserted ? `묶음 ${code.inserted.toUpperCase()}을 TO-BE에 삽입함` : '완료 · 확인됨'}
        </Item>

        <Item
          title="3. FE 작성"
          actions={step === 'fe' ? runOne(stage === 'fe' ? 'FE 다시' : '이 JSP FE 실행', stage !== 'confirmed' && stage !== 'fe') : undefined}
        >
          {stage === 'fe' ? '완료' : stage === 'confirmed' ? 'BE가 TO-BE에 들어감 — FE를 실행할 수 있습니다' : 'BE 묶음을 TO-BE에 삽입한 뒤에 실행할 수 있습니다'}
        </Item>

        <Item title="퍼블리싱 화면" actions={<Button size="xs" variant="default" onClick={() => setScreenOpen(true)}>{screen ? '바꾸기' : '지정'}</Button>}>
          {screen ? <code style={{ overflowWrap: 'anywhere' }}>{screen}</code> : <Text span c="dimmed" size="sm">미지정 — BE·FE 실행할 때 물어봅니다</Text>}
        </Item>

        <Group gap="xs">
          <Button size="xs" variant="subtle" leftSection={<IconFileSearch size={14} />} onClick={() => openDoc(asisDoc(rel))}>AS-IS 원문 보기</Button>
        </Group>
      </Stack>
      <ScreenModal rel={rel} opened={screenOpen} onClose={() => setScreenOpen(false)} />
    </Paper>
  );
}
