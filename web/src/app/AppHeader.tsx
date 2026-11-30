import { ActionIcon, Badge, Box, Burger, Button, Group, Loader, SegmentedControl, Stack, Text, Title, Tooltip, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand, IconMoon, IconSettings, IconSun } from '@/components/icons';
import { tokenMissing } from '@/api/client';
import type { ClaudeLlmInfo } from '@/api/types';
import { HelpTip } from '@/components';
import { jobCounts, useJobRunning, useJobStore } from '@/features/job';
import { useClaudeLlmStore, type LlmProbe } from '@/features/llm/llmStore';
import { ManualButton } from '@/features/manual/ManualButton';
import { JobStatusBadge } from '@/features/runConfirm/JobStatusBadge';
import { useUiStore, type AppMode } from './uiStore';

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
    const what = job.config.kind === 'learn' ? `학습 ${job.config.round?.toUpperCase() ?? ''}` : job.config.kind === 'analyze' ? 'AS-IS 분석' : '이관';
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

/** 넓은 화면용 사이드바 접기·펴기 (좁은 화면은 햄버거 버튼) */
function NavToggle() {
  const collapsed = useUiStore(s => s.navCollapsed);
  const toggle = useUiStore(s => s.toggleNav);
  const label = collapsed ? '입력 패널 펴기' : '입력 패널 접기';
  return (
    <Tooltip label={label}>
      <ActionIcon variant="subtle" color="gray" size="lg" aria-label={label} aria-expanded={!collapsed} onClick={toggle} visibleFrom="sm" style={{ flex: 'none' }}>
        {collapsed ? <IconLayoutSidebarLeftExpand size={18} /> : <IconLayoutSidebarLeftCollapse size={18} />}
      </ActionIcon>
    </Tooltip>
  );
}

/** 상단 모드 토글 [학습 | 코드 작성] — 실행 중에도 바꿀 수 있지만 실행 버튼은 작업이 끝날 때까지 잠긴다 */
function ModeToggle() {
  const mode = useUiStore(s => s.mode);
  const setMode = useUiStore(s => s.setMode);
  return (
    <Group gap={4} wrap="nowrap" style={{ flex: 'none' }}>
      <SegmentedControl
        size="xs"
        value={mode}
        onChange={v => setMode(v as AppMode)}
        color={mode === 'learn' ? 'violet' : 'blue'}
        data={[{ value: 'learn', label: '학습' }, { value: 'code', label: '코드 작성' }]}
        aria-label="모드"
      />
      <HelpTip help="mode" />
    </Group>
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

export function AppHeader({ navOpened, onToggleNav }: { navOpened: boolean; onToggleNav: () => void }) {
  const openSettings = useUiStore(s => s.openSettings);
  const status = useStatusText();
  const connection = useJobStore(s => s.connection);
  const running = useJobRunning();
  const learn = useUiStore(s => s.mode === 'learn');

  return (
    <Group h="100%" px="md" gap="sm" wrap="nowrap">
      <Burger opened={navOpened} onClick={onToggleNav} hiddenFrom="sm" size="sm" aria-label="입력 패널 열기" />
      <NavToggle />
      <Title order={1} fz={16} miw={0} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        JSP → Spring Boot + React 이관 콘솔
      </Title>
      <ModeToggle />
      {learn && <Badge color="violet" variant="filled" tt="none" visibleFrom="md" style={{ flex: 'none' }}>학습 모드</Badge>}
      <Box flex={1} />
      {/* 진행 중이면 무엇을·얼마나·남은 시간을 배지로, 아니면 연결 상태 글자 */}
      {running && connection === 'ok' ? (
        <Box visibleFrom="sm" style={{ flex: 'none' }}><JobStatusBadge /></Box>
      ) : (
        <Text size="sm" c={connection === 'failed' || connection === 'lost' ? 'red' : 'dimmed'} truncate="end" visibleFrom="sm">
          {status}
        </Text>
      )}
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
