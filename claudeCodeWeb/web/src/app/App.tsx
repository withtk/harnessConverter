import { useEffect } from 'react';
import { Alert, AppShell, Badge, Tabs } from '@mantine/core';
import { hasToken } from '@/api/client';
import { useApp, type View } from '@/store';
import { StatusHeader } from '@/features/header/StatusHeader';
import { HistorySidebar } from '@/features/sidebar/HistorySidebar';
import { ChatView } from '@/features/chat/ChatView';
import { CatalogView } from '@/features/catalog/CatalogView';
import { DocsView } from '@/features/docs/DocsView';
import { SettingsView } from '@/features/settings/SettingsView';

export function App() {
  const init = useApp(s => s.init);
  const view = useApp(s => s.view);
  const setView = useApp(s => s.setView);
  const pending = useApp(s => s.status.pending.length);
  const inspect = useApp(s => s.inspect);
  useEffect(() => init(), [init]);

  const mcpCount = inspect?.mcp?.length ?? 0;
  const skillCount = inspect?.skills?.length ?? 0;

  return (
    <AppShell header={{ height: 56 }} navbar={{ width: 290, breakpoint: 'sm' }} padding={0}>
      <AppShell.Header>
        <StatusHeader />
      </AppShell.Header>
      <AppShell.Navbar>
        <HistorySidebar />
      </AppShell.Navbar>
      <AppShell.Main h="100dvh" style={{ display: 'flex', flexDirection: 'column' }}>
        {!hasToken && (
          <Alert color="red" m="md" title="서버와 연결할 수 없습니다">
            서버(<code>npm start</code>)를 먼저 켠 뒤 이 페이지를 새로고침하세요.
          </Alert>
        )}
        <Tabs value={view} onChange={v => setView((v as View) || 'chat')} keepMounted={false} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Tabs.List px="md">
            <Tabs.Tab value="chat" rightSection={pending ? <Badge size="xs" color="red" circle>{pending}</Badge> : null}>대화</Tabs.Tab>
            <Tabs.Tab value="catalog" rightSection={inspect?.ok ? <Badge size="xs" variant="light" color="gray">{mcpCount}·{skillCount}</Badge> : null}>MCP · 스킬</Tabs.Tab>
            <Tabs.Tab value="docs">문서(MD)</Tabs.Tab>
            <Tabs.Tab value="settings">설정</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="chat" style={{ flex: 1, minHeight: 0 }}><ChatView /></Tabs.Panel>
          <Tabs.Panel value="catalog" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}><CatalogView /></Tabs.Panel>
          <Tabs.Panel value="docs" style={{ flex: 1, minHeight: 0 }}><DocsView /></Tabs.Panel>
          <Tabs.Panel value="settings" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}><SettingsView /></Tabs.Panel>
        </Tabs>
      </AppShell.Main>
    </AppShell>
  );
}
