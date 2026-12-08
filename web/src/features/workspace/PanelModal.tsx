import { Modal, Text } from '@mantine/core';
import { useUiStore, type Panel } from '@/app/uiStore';
import { ArchivePanel } from '../archive/ArchivePanel';
import { LearnPanel } from '../learn/LearnPanel';
import { OutputPanel } from '../output/OutputPanel';
import { DonePanel } from '../done/DonePanel';

const TITLE: Record<Panel, string> = { rounds: '분석 기록', archive: '아카이브 (공통 API·SQL·RFC·JS 함수)', output: '결과 파일', done: '완료 목록' };

/** 가끔 보는 화면(분석 기록·아카이브·결과 파일·완료 목록)은 필요할 때 큰 팝업으로 */
export function PanelModal() {
  const panel = useUiStore(s => s.panel);
  const close = useUiStore(s => s.closePanel);
  return (
    <Modal opened={!!panel} onClose={close} size="90%" title={panel && <Text fw={700}>{TITLE[panel]}</Text>}>
      {panel === 'rounds' && <LearnPanel />}
      {panel === 'archive' && <ArchivePanel active />}
      {panel === 'output' && <OutputPanel active />}
      {panel === 'done' && <DonePanel />}
    </Modal>
  );
}
