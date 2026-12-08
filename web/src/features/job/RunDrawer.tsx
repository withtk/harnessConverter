import { Drawer, Text } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { RunPanel } from './RunPanel';

/** 실행 로그: 실행하면 아래에서 올라온다. 닫아도 작업은 계속되고, 헤더 배지나 "실행 로그"로 다시 연다 */
export function RunDrawer() {
  const opened = useUiStore(s => s.runOpen);
  const close = useUiStore(s => s.closeRun);
  return (
    <Drawer
      opened={opened}
      onClose={close}
      position="bottom"
      size="75%"
      title={<Text fw={700}>실행 로그</Text>}
      overlayProps={{ backgroundOpacity: 0.25 }}
    >
      <RunPanel />
    </Drawer>
  );
}
