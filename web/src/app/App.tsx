import { useEffect } from 'react';
import { AppShell, ScrollArea } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useJobStore } from '@/features/job';
import { useClaudeLlmSync } from '@/features/llm/llmStore';
import { SettingsModal } from '@/features/settings/SettingsModal';
import { Sidebar } from '@/features/sidebar/Sidebar';
import { DocModal } from '@/features/doc/DocModal';
import { RunConfirmModal } from '@/features/runConfirm/RunConfirmModal';
import { AssistantWidget } from '@/features/assistant/AssistantWidget';
import { useUiStore } from './uiStore';
import { AppHeader } from './AppHeader';
import { MainTabs } from './MainTabs';

export function App() {
  const [navOpened, { toggle }] = useDisclosure(false);
  const learn = useUiStore(s => s.mode === 'learn');
  const navCollapsed = useUiStore(s => s.navCollapsed);
  const connected = useJobStore(s => s.connection !== 'checking' && s.connection !== 'failed');

  useEffect(() => {
    // 서버 연결 확인 → 마지막 작업 이어 보기
    useJobStore.getState().init().catch(() => {});
  }, []);
  // 연결되면 Claude Code 가 쓰는 LLM 을 읽고, 실행 위치가 바뀔 때마다 다시 읽는다
  useClaudeLlmSync(connected);

  return (
    <AppShell
      header={{ height: 52 }}
      navbar={{ width: 360, breakpoint: 'sm', collapsed: { mobile: !navOpened, desktop: navCollapsed } }}
      padding="md"
    >
      <AppShell.Header
        // 학습 모드는 보라 바탕 (반투명 색 아래 본문 바탕을 깔아 스크롤해도 비치지 않게)
        style={learn ? { background: 'linear-gradient(var(--mantine-color-violet-light), var(--mantine-color-violet-light)), var(--mantine-color-body)' } : undefined}
      >
        <AppHeader navOpened={navOpened} onToggleNav={toggle} />
      </AppShell.Header>
      <AppShell.Navbar>
        <AppShell.Section grow component={ScrollArea} p="md">
          <Sidebar />
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main miw={0}>
        <MainTabs />
      </AppShell.Main>
      <SettingsModal />
      <DocModal />
      <RunConfirmModal />
      <AssistantWidget />
    </AppShell>
  );
}
