import { ActionIcon, Box, Group, Indicator, Text, Title, Tooltip, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconSettings } from '@/components/icons';
import { tokenMissing } from '@/api/client';
import { KIND_TECH } from '@/api/types';
import { useJobStore } from '@/features/job';
import { useClaudeLlmStore } from '@/features/llm/llmStore';
import { HelpMenu } from '@/features/manual/ManualButton';
import { useConfigStore } from '@/features/config/configStore';
import { useUiStore } from './uiStore';

/** 서버에 붙지 못했을 때만 한 줄 */
function useConnectionProblem() {
  const connection = useJobStore(s => s.connection);
  const error = useJobStore(s => s.connectionError);
  if (connection === 'failed') {
    if (!tokenMissing) return '서버 연결 실패: ' + error;
    return import.meta.env.DEV
      ? 'server.mjs 가 실행 중이 아닙니다 — npm start 후 새로고침'
      : 'npm start 후 http://127.0.0.1:4317 로 여세요';
  }
  if (connection === 'lost') return '서버 연결 끊김 — 재연결 중';
  return '';
}

/** 지금 연 프로젝트: 폴더 이름 + Vert.x/JSP. 누르면 프로젝트 바꾸기 */
function ProjectChip() {
  const asis = useConfigStore(s => s.cfg.asis);
  const kind = useConfigStore(s => s.cfg.kind);
  const openProject = useUiStore(s => s.openProject);
  const name = asis.replace(/[\\/]+$/, '').split(/[\\/]/).pop();
  return (
    <Tooltip label={asis ? `${asis} — 눌러서 바꾸기` : '분석할 프로젝트를 고르세요'} maw={480} multiline>
      <UnstyledButton onClick={openProject} miw={0} px={10} py={4} style={{ borderRadius: 'var(--mantine-radius-sm)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <Text size="sm" fw={600} truncate="end">{name || '프로젝트 열기'}</Text>
        {kind && <Text size="xs" c="dimmed" style={{ flex: 'none' }}>{KIND_TECH[kind]}</Text>}
        <IconChevronDown size={14} style={{ flex: 'none', opacity: 0.6 }} />
      </UnstyledButton>
    </Tooltip>
  );
}

/** 헤더: 이름 · 프로젝트 · (문제가 있을 때만 한 줄) · 도움말 · 설정 */
export function AppHeader() {
  const openSettings = useUiStore(s => s.openSettings);
  const problem = useConnectionProblem();
  // LLM 실제 호출이 실패하면 설정 아이콘에 빨간 점
  const llmFailed = useClaudeLlmStore(s => s.probe.state === 'fail');

  return (
    <Group h="100%" px="md" gap="xs" wrap="nowrap">
      <Title order={1} fz={15} fw={800} style={{ flex: 'none', whiteSpace: 'nowrap' }}>코드 분석기</Title>
      <Text c="dimmed" style={{ flex: 'none' }}>/</Text>
      <ProjectChip />
      <Box flex={1} />
      {problem && <Text size="sm" c="red" truncate="end">{problem}</Text>}
      <HelpMenu />
      <Indicator disabled={!llmFailed} color="red" size={8} offset={4}>
        <ActionIcon variant="subtle" color="gray" size="lg" aria-label="설정" onClick={() => openSettings()}>
          <IconSettings size={18} />
        </ActionIcon>
      </Indicator>
    </Group>
  );
}
