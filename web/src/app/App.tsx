import { useEffect } from 'react';
import { AppShell } from '@mantine/core';
import { useJobStore } from '@/features/job';
import { RunDrawer } from '@/features/job/RunDrawer';
import { useClaudeLlmSync } from '@/features/llm/llmStore';
import { SettingsModal } from '@/features/settings/SettingsModal';
import { DocModal } from '@/features/doc/DocModal';
import { RunConfirmModal } from '@/features/runConfirm/RunConfirmModal';
import { AssistantWidget } from '@/features/assistant/AssistantWidget';
import { ProjectModal } from '@/features/project/ProjectModal';
import { useConfigStore } from '@/features/config/configStore';
import { useScanStore } from '@/features/scan/scanStore';
import { PanelModal } from '@/features/workspace/PanelModal';
import { BundleModal } from '@/features/bundle/BundleModal';
import { Workspace } from '@/features/workspace/Workspace';
import { useUiStore } from './uiStore';
import { AppHeader } from './AppHeader';

export function App() {
  const connected = useJobStore(s => s.connection !== 'checking' && s.connection !== 'failed');

  useEffect(() => {
    // 서버 연결 확인 → 마지막 작업 이어 보기
    useJobStore.getState().init().catch(() => {});
  }, []);
  // 연결되면: AS-IS가 없으면 프로젝트 팝업 (TO-BE는 코드 작성 때만 필요), 있으면 바로 스캔 — 저장된 경로로 스캔이 안 되면 다시 프로젝트 팝업
  useEffect(() => {
    if (!connected) return;
    const { asis } = useConfigStore.getState().cfg;
    const openProject = () => useUiStore.getState().openProject();
    if (!asis.trim()) openProject();
    else if (!useScanStore.getState().result) void useScanStore.getState().scan().then(ok => ok || openProject());
  }, [connected]);
  // 연결되면 Claude Code 가 쓰는 LLM 을 읽고, 실행 위치가 바뀔 때마다 다시 읽는다
  useClaudeLlmSync(connected);

  return (
    <AppShell header={{ height: 52 }} padding="md">
      <AppShell.Header>
        <AppHeader />
      </AppShell.Header>
      <AppShell.Main miw={0}>
        <Workspace />
      </AppShell.Main>
      <ProjectModal />
      <SettingsModal />
      <PanelModal />
      <BundleModal />
      <RunDrawer />
      <DocModal />
      <RunConfirmModal />
      <AssistantWidget />
    </AppShell>
  );
}
