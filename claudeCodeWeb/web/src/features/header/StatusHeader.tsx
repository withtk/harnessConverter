import { useEffect, useState, type ReactNode } from 'react';
import { ActionIcon, Badge, Box, Button, Divider, Group, Loader, Popover, Progress, Stack, Switch, Text, Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useApp } from '@/store';
import type { Inspect, LlmState, Status } from '@/api/types';

const MODE_LABEL: Record<string, string> = { default: '기본(묻기)', acceptEdits: '편집 자동허용', plan: '계획 모드', bypassPermissions: '권한 검사 끔' };
const PHASE_LABEL: Record<NonNullable<Status['running']>['phase'], string> = { thinking: '응답 생성 중', tool: '도구 실행 중', approval: '승인 대기', compacting: '대화 압축 중', retrying: 'API 재시도 중' };
const PROVIDER_LABEL: Record<string, string> = { firstParty: 'Anthropic', bedrock: 'AWS Bedrock', vertex: 'Google Vertex', foundry: 'Azure Foundry', gateway: '게이트웨이' };
const LIMIT_LABEL: Record<string, string> = { five_hour: '5시간', seven_day: '7일', seven_day_opus: '7일(Opus)', seven_day_sonnet: '7일(Sonnet)', overage: '추가 사용량' };

function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [active, ms]);
  return now;
}
const dur = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}초`;
  if (s < 3600) return `${Math.floor(s / 60)}분 ${s % 60}초`;
  return `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분`;
};
const ago = (t: number | null | undefined, now: number) => (t ? `${dur(now - t)} 전` : '-');
const clock = (t?: number) => {
  if (!t) return '';
  const d = new Date(t < 1e12 ? t * 1000 : t);
  const sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString('ko-KR', sameDay ? { hour: '2-digit', minute: '2-digit' } : { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const ktok = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/** LLM 연결 상태 한 줄 판정 — 가장 심각한 것부터 */
function llmVerdict(sseOk: boolean, inspect: Inspect | null, llm: LlmState | null): { color: string; label: string; pulse?: boolean } {
  if (!sseOk) return { color: 'gray', label: '알 수 없음 (서버 끊김)' };
  if (!inspect || !llm) return { color: 'gray', label: '확인 중', pulse: true };
  if (!inspect.ok) return { color: 'red', label: 'Claude Code 오류' };
  const resets = llm.rateLimit?.resetsAt ? (llm.rateLimit.resetsAt < 1e12 ? llm.rateLimit.resetsAt * 1000 : llm.rateLimit.resetsAt) : 0;
  if (llm.rateLimit?.status === 'rejected' && (!resets || resets > Date.now())) return { color: 'red', label: `사용 한도 초과${llm.rateLimit.resetsAt ? ` · ${clock(llm.rateLimit.resetsAt)} 재개` : ''}` };
  if (llm.lastError) return { color: 'red', label: llm.lastError.label };
  if (llm.retry) return { color: 'yellow', label: `재시도 ${llm.retry.attempt}/${llm.retry.max}`, pulse: true };
  if (llm.reachable === false) return { color: 'red', label: 'API 연결 안 됨' };
  if (llm.rateLimit?.status === 'allowed_warning') return { color: 'yellow', label: `한도 임박${llm.rateLimit.utilization != null ? ` ${Math.round(llm.rateLimit.utilization * 100)}%` : ''}` };
  if (llm.checkError) return { color: 'yellow', label: `API 응답 이상 (${llm.checkError})` };
  return { color: 'teal', label: llm.latencyMs != null ? `연결됨 · ${llm.latencyMs}ms` : '연결됨' };
}

function UsageBar({ pct, note }: { pct: number; note: string }) {
  const p = Math.round(pct * 100);
  return (
    <Group gap={6} wrap="nowrap">
      <Progress value={p} w={90} size="sm" color={p >= 90 ? 'red' : p >= 70 ? 'yellow' : 'teal'} />
      <Text span size="xs">{p}%{note ? ` · ${note}` : ''}</Text>
    </Group>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <Group gap="xs" wrap="nowrap" align="flex-start">
      <Text size="xs" c="dimmed" w={88} style={{ flexShrink: 0 }}>{k}</Text>
      <Text size="xs" style={{ wordBreak: 'break-all' }}>{v}</Text>
    </Group>
  );
}

/** 헤더의 상태 칩: 점 + 제목 + 값, 누르면 상세 */
function StatusChip({ title, color, label, pulse, children, width = 340 }: { title: string; color: string; label: ReactNode; pulse?: boolean; children: ReactNode; width?: number }) {
  return (
    <Popover width={width} position="bottom-end" withArrow shadow="md">
      <Popover.Target>
        <UnstyledButton px={10} py={4} style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 999, maxWidth: 360 }}>
          <Group gap={7} wrap="nowrap">
            <Box w={9} h={9} className={pulse ? 'pulse' : undefined} style={{ borderRadius: 9, flexShrink: 0, background: `var(--mantine-color-${color}-6)` }} />
            <Text size="xs" c="dimmed" fw={600} style={{ whiteSpace: 'nowrap' }}>{title}</Text>
            <Text size="sm" fw={600} truncate="end">{label}</Text>
          </Group>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>{children}</Popover.Dropdown>
    </Popover>
  );
}

export function StatusHeader() {
  const sseOk = useApp(s => s.sseOk);
  const settings = useApp(s => s.settings);
  const inspect = useApp(s => s.inspect);
  const inspecting = useApp(s => s.inspecting);
  const llm = useApp(s => s.llm);
  const server = useApp(s => s.server);
  const status = useApp(s => s.status);
  const history = useApp(s => s.history);
  const save = useApp(s => s.saveSettings);
  const setView = useApp(s => s.setView);
  const checkLlm = useApp(s => s.checkLlm);
  const runInspect = useApp(s => s.runInspect);
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const run = status.running;
  const now = useNow(true, run ? 1000 : 15000);
  const [checking, setChecking] = useState(false);

  const project = settings?.projectDir ?? '';
  const projectName = project.split('/').filter(Boolean).pop() || project;
  const lastModel = history.find(h => h.model)?.model;
  const model = run?.model || settings?.model || lastModel || '기본 모델';
  const auth = inspect?.account?.subscriptionType || (inspect?.account?.apiKeySource && inspect.account.apiKeySource !== 'none' ? 'API 키' : '');
  const provider = PROVIDER_LABEL[inspect?.account?.apiProvider ?? ''] || inspect?.account?.apiProvider || 'Anthropic';
  const v = llmVerdict(sseOk, inspect, llm);
  // 구독 사용량 (실행할 때 받은 마지막 값)
  const windows = Object.entries(llm?.rateLimit?.unifiedWindows ?? {}).filter(([, w]) => w.utilization != null);
  const fiveHour = llm?.rateLimit?.unifiedWindows?.five_hour?.utilization;

  const today = new Date().toDateString();
  const todayRuns = history.filter(h => new Date(h.startedAt).toDateString() === today);
  const todayCost = todayRuns.reduce((s, h) => s + (h.costUsd ?? 0), 0);

  // 가동 상태
  const op = !sseOk ? { color: 'red', label: '서버 꺼짐', pulse: false }
    : run ? { color: run.phase === 'approval' ? 'orange' : run.phase === 'retrying' ? 'yellow' : 'blue', label: `${PHASE_LABEL[run.phase]}${run.phase === 'tool' && run.currentTool ? ` · ${run.currentTool}` : ''} · ${dur(now - run.startedAt)}`, pulse: true }
    : { color: 'teal', label: '대기 중', pulse: false };

  const recheck = async () => {
    setChecking(true);
    try { await Promise.all([checkLlm(), runInspect()]); }
    catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
    finally { setChecking(false); }
  };
  const toggleAuto = async (on: boolean) => {
    try { await save({ autoApprove: on }); notifications.show({ message: on ? '모든 승인 질문을 자동으로 허용합니다' : '승인 질문을 화면에서 묻습니다', color: on ? 'orange' : 'gray' }); }
    catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  };

  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="sm">
      <Group gap="sm" wrap="nowrap" miw={0}>
        <Text fw={800} size="lg" style={{ whiteSpace: 'nowrap' }}><Text span c="orange" inherit>✳</Text> Claude Code Web</Text>
        <Tooltip label={project}>
          <Badge variant="light" color="gray" tt="none" maw={200} style={{ cursor: 'pointer' }} onClick={() => setView('settings')} visibleFrom="sm">📁 {projectName}</Badge>
        </Tooltip>
      </Group>

      <Group gap="xs" wrap="nowrap">
        <StatusChip title="LLM" width={390} color={v.color} pulse={v.pulse} label={<>{v.label} <Text span c="dimmed" size="xs" fw={500}>· {model}{fiveHour != null ? ` · 5시간 ${Math.round(fiveHour * 100)}%` : ''}</Text></>}>
          <Stack gap={6}>
            <Group justify="space-between"><Text fw={700} size="sm">LLM 연결</Text><Badge color={v.color} variant="light" tt="none">{v.label}</Badge></Group>
            <Row k="모델" v={model} />
            <Row k="제공자" v={provider} />
            <Row k="인증" v={inspect?.ok ? `${auth || '-'}${inspect.account?.email ? ` · ${inspect.account.email}` : ''}` : (inspect?.error?.split('\n')[0] ?? '-')} />
            <Row k="API 주소" v={llm?.skipped ? `${llm.skipped} (직접 점검 안 함)` : llm?.baseUrl || '-'} />
            <Row k="응답 시간" v={llm?.reachable === false ? <Text span c="red" size="xs">닿지 않음 — {llm.checkError}</Text> : llm?.latencyMs != null ? `${llm.latencyMs}ms` : '-'} />
            <Row k="마지막 점검" v={`${ago(llm?.checkedAt, now)} (1분마다)`} />
            {windows.length > 0 && <Text size="xs" c="dimmed">사용량은 마지막 실행 때 받은 값입니다 ({ago(llm?.rateLimit?.at, now)}).</Text>}
            {windows.map(([k, w]) => (
              <Row key={k} k={`사용량 ${LIMIT_LABEL[k] ?? k}`} v={<UsageBar pct={w.utilization!} note={w.resetsAt ? `${clock(w.resetsAt)} 초기화` : ''} />} />
            ))}
            {llm?.rateLimit && windows.length === 0 && (
              <Row k="사용 한도" v={`${llm.rateLimit.status === 'rejected' ? '초과' : llm.rateLimit.status === 'allowed_warning' ? '임박' : '여유'}${llm.rateLimit.rateLimitType ? ` · ${LIMIT_LABEL[llm.rateLimit.rateLimitType] ?? llm.rateLimit.rateLimitType}` : ''}${llm.rateLimit.utilization != null ? ` · ${Math.round(llm.rateLimit.utilization * 100)}%` : ''}${llm.rateLimit.resetsAt ? ` · ${clock(llm.rateLimit.resetsAt)} 초기화` : ''}`} />
            )}
            {llm?.retry && <Row k="재시도" v={<Text span c="yellow.8" size="xs">{llm.retry.attempt}/{llm.retry.max} · {llm.retry.errorStatus ?? ''} {llm.retry.error}</Text>} />}
            {llm?.lastError && <Row k="최근 오류" v={<Text span c="red" size="xs">{llm.lastError.label} ({ago(llm.lastError.at, now)})</Text>} />}
            <Row k="Claude Code" v={inspect?.version ?? '-'} />
            <Text size="xs" c="dimmed">API 점검은 내용 없는 HEAD 요청이라 토큰이 들지 않습니다.</Text>
            <Group gap="xs"><Button size="compact-xs" variant="light" onClick={recheck} loading={checking || inspecting}>다시 점검</Button><Button size="compact-xs" variant="subtle" onClick={() => setView('settings')}>연결 설정</Button></Group>
          </Stack>
        </StatusChip>

        <StatusChip title="가동" color={op.color} pulse={op.pulse} label={op.label}>
          <Stack gap={6}>
            <Group justify="space-between"><Text fw={700} size="sm">가동 상태</Text><Badge color={op.color} variant="light" tt="none">{run ? '실행 중' : sseOk ? '대기 중' : '서버 꺼짐'}</Badge></Group>
            <Row k="서버" v={sseOk && server ? `켜짐 · ${dur(now - server.startedAt)}째 · 포트 ${server.port} · pid ${server.pid}` : <Text span c="red" size="xs">연결 끊김 — npm start 로 켜세요</Text>} />
            {run ? (
              <>
                <Row k="단계" v={`${PHASE_LABEL[run.phase]}${run.currentTool ? ` (${run.currentTool})` : ''}`} />
                <Row k="명령" v={run.prompt.length > 80 ? run.prompt.slice(0, 80) + '…' : run.prompt} />
                <Row k="경과" v={dur(now - run.startedAt)} />
                <Row k="진행" v={`${run.turns}턴 · 출력 ${ktok(run.outputTokens)} 토큰`} />
                <Row k="세션" v={run.sessionId ?? '시작 중'} />
                {status.pending.length > 0 && <Row k="승인 대기" v={<Text span c="orange" size="xs" fw={700}>{status.pending.length}건</Text>} />}
              </>
            ) : <Row k="Claude" v="실행 중인 명령 없음" />}
            <Row k="권한 모드" v={MODE_LABEL[settings?.permissionMode ?? 'default']} />
            <Row k="자동승인" v={settings?.autoApprove ? '켜짐' : '꺼짐'} />
            <Divider />
            <Row k="오늘" v={`명령 ${todayRuns.length}건 · $${todayCost.toFixed(4)}`} />
          </Stack>
        </StatusChip>

        {status.pending.length > 0 && (
          <Badge color="red" tt="none" style={{ cursor: 'pointer' }} onClick={() => setView('chat')}>승인 대기 {status.pending.length}</Badge>
        )}
        {run && <Loader size="xs" />}
        <Tooltip label="켜면 모든 승인 질문에 자동으로 '허용'합니다. 설정의 차단 규칙에 걸린 명령은 그래도 막힙니다.">
          <Switch size="md" color="orange" checked={settings?.autoApprove ?? false} onChange={e => toggleAuto(e.currentTarget.checked)} label="자동승인" disabled={!settings} styles={{ label: { whiteSpace: 'nowrap' } }} />
        </Tooltip>
        <ActionIcon variant="subtle" color="gray" onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')} aria-label="테마 전환">
          {scheme === 'dark' ? '☀' : '☾'}
        </ActionIcon>
      </Group>
    </Group>
  );
}
