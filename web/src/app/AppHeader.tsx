import { ActionIcon, Badge, Box, Button, Group, Loader, Stack, Text, Title, Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { IconFolder, IconMoon, IconSettings, IconSun } from '@/components/icons';
import { tokenMissing } from '@/api/client';
import type { ClaudeLlmInfo } from '@/api/types';
import { jobCounts, UsageBadge, useJobRunning, useJobStore } from '@/features/job';
import { useClaudeLlmStore, type LlmProbe } from '@/features/llm/llmStore';
import { ManualButton } from '@/features/manual/ManualButton';
import { JobActivity, JobStatusBadge } from '@/features/runConfirm/JobStatusBadge';
import { useConfigStore } from '@/features/config/configStore';
import { projectLabel } from '@/features/project/ProjectModal';
import { useUiStore } from './uiStore';

function useStatusText() {
  const connection = useJobStore(s => s.connection);
  const error = useJobStore(s => s.connectionError);
  const job = useJobStore(s => s.job);
  const running = useJobRunning();

  if (connection === 'checking') return '서버 연결 확인 중…';
  if (connection === 'failed') {
    if (!tokenMissing) return '서버 연결 실패: ' + error;
    return import.meta.env.DEV
      ? 'server.mjs 가 실행 중이 아닙니다 — npm start 실행 후 새로고침하세요'
      : '파일로 열었습니다 — jsp-harness 폴더에서 npm start 실행 후 http://127.0.0.1:4317 로 여세요';
  }
  if (connection === 'lost') return '서버 연결 끊김 — 재연결 중';
  if (running && job) {
    const c = jobCounts(job);
    const what = job.config.kind === 'learn' ? `분석 ${job.config.round?.toUpperCase() ?? ''}` : job.config.kind === 'analyze' ? '전체 구조 분석' : '코드 작성(예전)';
    return `${what} 실행 중 · ${c.finished}/${c.total}`;
  }
  return '서버 연결됨';
}

function ColorSchemeToggle() {
  const { setColorScheme } = useMantineColorScheme();
  const dark = useComputedColorScheme('light') === 'dark';
  return (
    <Tooltip label={dark ? '밝은 화면' : '어두운 화면'}>
      <ActionIcon variant="default" size="lg" aria-label="화면 테마 바꾸기" onClick={() => setColorScheme(dark ? 'light' : 'dark')}>
        {dark ? <IconSun size={16} /> : <IconMoon size={16} />}
      </ActionIcon>
    </Tooltip>
  );
}

/** 배지 툴팁 — 제목(굵게·밑줄) 아래에 항목별로 들여 써서 보여 준다 */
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
  // 호출이 성공했으면 Claude Code 가 실제로 붙은 모델을 보여 준다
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

/** 지금 연 프로젝트 (AS-IS → TO-BE). 누르면 프로젝트 팝업 */
function ProjectChip() {
  const asis = useConfigStore(s => s.cfg.asis);
  const tobe = useConfigStore(s => s.cfg.tobe);
  const scanDirs = useConfigStore(s => s.cfg.scanDirs);
  const kind = useConfigStore(s => s.cfg.kind);
  const openProject = useUiStore(s => s.openProject);
  return (
    <Tooltip label={asis ? <Stack gap={2}><Text size="xs">AS-IS: {asis}</Text><Text size="xs">TO-BE: {tobe || '–'}</Text><Text size="xs" c="dimmed">누르면 바꿉니다</Text></Stack> : '분석할 프로젝트를 고르세요'} multiline maw={480}>
      <UnstyledButton
        onClick={openProject}
        miw={0}
        px={10}
        py={4}
        style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 'var(--mantine-radius-sm)', display: 'flex', alignItems: 'center', gap: 6 }}
      >
        <IconFolder size={14} style={{ flex: 'none' }} />
        <Text size="sm" ff="monospace" truncate="end">{projectLabel(asis, tobe, kind === 'post' ? scanDirs : '', kind)}</Text>
      </UnstyledButton>
    </Tooltip>
  );
}

export function AppHeader() {
  const openSettings = useUiStore(s => s.openSettings);
  const status = useStatusText();
  const connection = useJobStore(s => s.connection);
  const running = useJobRunning();

  return (
    <Group h="100%" px="md" gap="sm" wrap="nowrap">
      <Title order={1} fz={16} style={{ flex: 'none', whiteSpace: 'nowrap' }}>
        코드 분석기
      </Title>
      <ProjectChip />
      <Box flex={1} />
      {/* 진행 중이면 무엇을·얼마나·남은 시간을 배지로, 아니면 연결 상태 글자 */}
      {running && connection === 'ok' ? (
        <>
          <JobActivity />
          <Box visibleFrom="sm" style={{ flex: 'none' }}><JobStatusBadge /></Box>
        </>
      ) : (
        <Text size="sm" c={connection === 'failed' || connection === 'lost' ? 'red' : 'dimmed'} truncate="end" visibleFrom="md">
          {status}
        </Text>
      )}
      {connection === 'ok' && <UsageBadge />}
      <Group gap="xs" wrap="nowrap" style={{ flex: 'none' }}>
        <LlmBadge />
        <ColorSchemeToggle />
        <ManualButton />
        <Button variant="default" leftSection={<IconSettings size={16} />} onClick={() => openSettings()} visibleFrom="sm">
          설정
        </Button>
        <ActionIcon variant="default" size="lg" aria-label="설정" onClick={() => openSettings()} hiddenFrom="sm">
          <IconSettings size={16} />
        </ActionIcon>
      </Group>
    </Group>
  );
}
