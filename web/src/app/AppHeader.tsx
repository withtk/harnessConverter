import { ActionIcon, Badge, Box, Group, Loader, Stack, Text, Title, Tooltip, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconSettings } from '@/components/icons';
import { tokenMissing } from '@/api/client';
import { KIND_TECH, type ClaudeLlmInfo } from '@/api/types';
import { UsageBadge, useJobRunning, useJobStore } from '@/features/job';
import { useClaudeLlmStore, type LlmProbe } from '@/features/llm/llmStore';
import { HelpMenu } from '@/features/manual/ManualButton';
import { JobActivity, JobStatusBadge } from '@/features/runConfirm/JobStatusBadge';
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

/** 배지 툴팁 — 제목 아래에 항목별로 */
function probeText(p: LlmProbe) {
  if (p.state === 'idle') return '확인 전';
  if (p.state === 'checking') return 'claude -p 로 실제 호출 확인 중…';
  if ('error' in p.result) return `실패 — ${p.result.error}`;
  const r = p.result;
  return r.ok ? `정상 (${(r.ms / 1000).toFixed(1)}s 응답)` : `실패 — ${r.text || '응답 없음'}`;
}

function LlmTooltip({ info, probe }: { info: ClaudeLlmInfo; probe: LlmProbe }) {
  const model = info.model || (info.resolvedModel ? `${info.resolvedModel} (Claude Code 기본값)` : '기본 모델 (Claude Code가 고름)');
  const rows: [string, string][] = [
    ['제공자', info.provider],
    ['모델', model],
    ['인증', info.auth],
    ['호출', probeText(probe)],
  ];
  return (
    <Stack gap={4} py={2}>
      <Text size="sm" fw={700} td="underline">연결된 LLM</Text>
      {rows.map(([k, v]) => (
        <Group key={k} gap="xs" wrap="nowrap" pl="sm" align="baseline">
          <Text size="xs" fw={700} w={44} style={{ flex: 'none' }}>{k}</Text>
          <Text size="xs" style={{ wordBreak: 'break-all' }}>{v}</Text>
        </Group>
      ))}
      <Text size="xs" c="dimmed" mt={4}>누르면 설정 &gt; LLM 탭이 열립니다</Text>
    </Stack>
  );
}

/** 연결된 LLM 모델명 + 실제 호출(claude -p) 결과 색: 초록 정상 · 노랑 확인 중 · 빨강 실패. 누르면 설정 > LLM 탭 */
function LlmBadge() {
  const info = useClaudeLlmStore(s => s.info);
  const probe = useClaudeLlmStore(s => s.probe);
  const connection = useJobStore(s => s.connection);
  const openSettings = useUiStore(s => s.openSettings);
  if (connection !== 'ok' && !info) return null;
  const probed = probe.state === 'ok' && !('error' in probe.result) ? probe.result.model : null;
  const model = info ? probed || info.model || info.resolvedModel || '기본 모델' : '확인 중…';
  const failed = probe.state === 'fail';
  const color = !info || probe.state === 'idle' ? 'gray' : probe.state === 'checking' ? 'yellow' : failed ? 'red' : 'green';
  const label = failed ? `LLM 연결 실패 · ${model}` : model;
  return (
    <Tooltip label={info ? <LlmTooltip info={info} probe={probe} /> : 'Claude Code 설정 읽는 중'} multiline maw={360}>
      <Badge
        component="button"
        type="button"
        variant="light"
        color={color}
        tt="none"
        maw={280}
        visibleFrom="xs"
        leftSection={probe.state === 'checking' ? <Loader size={10} color="yellow" /> : <Box w={8} h={8} style={{ borderRadius: 4, background: `var(--mantine-color-${color}-filled)` }} />}
        onClick={() => openSettings('llm')}
        aria-label={`연결된 LLM 모델: ${model} · ${probeText(probe)}`}
        style={{ flex: 'none', cursor: 'pointer' }}
      >
        {label}
      </Badge>
    </Tooltip>
  );
}

/** 헤더: 이름 · 프로젝트 · 상태(연결/진행·토큰) · LLM · 도움말 · 설정 */
export function AppHeader() {
  const openSettings = useUiStore(s => s.openSettings);
  const problem = useConnectionProblem();
  const connection = useJobStore(s => s.connection);
  const running = useJobRunning();

  return (
    <Group h="100%" px="md" gap="xs" wrap="nowrap">
      <Title order={1} fz={15} fw={800} style={{ flex: 'none', whiteSpace: 'nowrap' }}>코드 분석기</Title>
      <Text c="dimmed" style={{ flex: 'none' }}>/</Text>
      <ProjectChip />
      <Box flex={1} />
      {problem ? (
        <Text size="sm" c="red" truncate="end">{problem}</Text>
      ) : running ? (
        <>
          <JobActivity />
          <Box visibleFrom="sm" style={{ flex: 'none' }}><JobStatusBadge /></Box>
        </>
      ) : (
        <Text size="sm" c="dimmed" visibleFrom="sm" style={{ flex: 'none' }}>{connection === 'checking' ? '서버 연결 확인 중…' : '서버 연결됨'}</Text>
      )}
      {connection === 'ok' && <UsageBadge />}
      <LlmBadge />
      <HelpMenu />
      <ActionIcon variant="subtle" color="gray" size="lg" aria-label="설정" onClick={() => openSettings()}>
        <IconSettings size={18} />
      </ActionIcon>
    </Group>
  );
}
