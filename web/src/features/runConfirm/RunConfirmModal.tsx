import { type ReactNode } from 'react';
import { Alert, Badge, Button, Code, Group, List, Loader, Modal, Stack, Text } from '@mantine/core';
import type { JobKind } from '@/api/types';
import { scanDirsOf, useConfigStore, runOptions } from '../config/configStore';
import { findPreset } from '../config/presets';
import { useClaudeLlmStore } from '../llm/llmStore';
import { profileSummary, useProfileStore } from '../profile/profileStore';
import { useLearnStore } from '../learn/learnStore';
import { formatDuration, planTotal, useEstimate } from './estimate';
import { useRunConfirmStore, type RunPlan } from './runConfirmStore';
import classes from './runConfirm.module.css';

/** migrate 는 예전 코드 작성 작업 기록 (실행 로그에서만 보임) */
export const KIND_LABEL: Record<JobKind, string> = { analyze: '전체 구조 분석', learn: '파일별 분석', migrate: '코드 작성(예전)' };
export const KIND_COLOR: Record<JobKind, string> = { analyze: 'violet', learn: 'violet', migrate: 'gray' };

/** 제목 앞 배지 */
const planStep = (p: RunPlan) => (p.kind === 'learn' ? '파일별' : '전체 구조');

const planTitle = (p: RunPlan) =>
  p.kind === 'learn' ? (p.files.length ? '파일별 분석' : `${p.round?.toUpperCase() ?? ''} 종합만 다시`) : '전체 구조 분석';

/** 진행될 단계 — 사람이 읽는 순서 그대로 */
function steps(p: RunPlan, concurrency: number): string[] {
  const par = concurrency > 1 ? `동시에 ${concurrency}개씩` : '하나씩 차례로';
  if (p.kind === 'analyze') return [
    '콘솔이 AS-IS 코드의 지문(import·상속·XML·URL 등)을 뽑습니다',
    '하네스가 지문과 샘플 진입점을 따라가 보고 프레임워크 프로필을 씁니다',
    '콘솔이 섹션 형식·인용한 파일이 실제로 있는지 검증합니다',
  ];
  return p.files.length ? [
    `파일 ${p.files.length}개를 ${par} 끝까지 따라가 파일마다 분석 노트를 씁니다 (호출 사슬·데이터·TO-BE API 설계안)`,
    '통과한 노트를 종합해 전체 구조 프로필 개정안·분석 요약을 씁니다',
    '끝나면 승인 대기 — "분석 기록"에서 승인해야 프로필이 바뀝니다',
  ] : ['이 라운드에서 통과한 노트로 종합만 다시 실행합니다', '끝나면 승인 대기'];
}

function Row({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className={classes.row} data-strong={strong || undefined}>
      <span className={classes.label}>{label}</span>
      <span className={classes.value}>{children}</span>
    </div>
  );
}

function EstimateLine({ plan, concurrency }: { plan: RunPlan; concurrency: number }) {
  const command = useConfigStore(s => s.cfg.command);
  const llm = useClaudeLlmStore(s => s.info?.summary ?? '');
  const { data, loading, error } = useEstimate({ kind: plan.kind, command, llm });
  if (loading) return <Group gap={6}><Loader size="xs" /><Text size="sm" c="dimmed">지난 기록 확인 중…</Text></Group>;
  if (error) return <Text size="sm" c="dimmed">지난 기록을 읽지 못했습니다</Text>;
  const withMerge = plan.kind === 'learn';
  const total = planTotal(data, plan.files.length, plan.kind === 'analyze' ? 1 : concurrency, withMerge);
  if (!total) {
    return <Text size="sm" c="dimmed">이 하네스로 끝까지 실행한 기록이 없어 예상할 수 없습니다. 한 번 실행하면 다음부터 보입니다.</Text>;
  }
  const range = total.maxMs - total.minMs > 30_000 ? ` (${formatDuration(total.minMs)} ~ ${formatDuration(total.maxMs)})` : '';
  return (
    <Text size="sm">
      <b className={classes.eta}>{formatDuration(total.medianMs)}</b>{range}
      <Text component="span" size="xs" c="dimmed" ml={6}>{total.basis} 지난 기록 {total.n}회 기준</Text>
    </Text>
  );
}

const FILE_PREVIEW = 8;

function PlanBody({ plan }: { plan: RunPlan }) {
  const cfg = useConfigStore(s => s.cfg);
  const llm = useClaudeLlmStore(s => s.info);
  const profile = useProfileStore(s => s.info);
  const learnDir = useLearnStore(s => s.status?.dir);
  const { concurrency, timeoutMin } = runOptions(cfg);
  const conc = plan.kind === 'analyze' ? 1 : concurrency;
  const prof = profileSummary(profile, cfg.asis);
  const model = llm ? llm.model || llm.resolvedModel || '기본 모델' : '확인 중…';

  return (
    <Stack gap="md">
      <section>
        <h3 className={classes.h}>출력 위치</h3>
        {plan.kind === 'analyze' ? (
          <Alert variant="light" color="gray" p="xs">
            분석은 TO-BE에 쓰지 않습니다. 프로필은 콘솔 폴더의 <Code>.profiles/</Code> 아래에 저장됩니다.
          </Alert>
        ) : (
          <div className={classes.tobe}>
            <Text size="xs" fw={700} c="dimmed">분석 결과 폴더 (이 콘솔 안, AS-IS별)</Text>
            <Text className={classes.tobePath}>{learnDir || '.profiles/<AS-IS 폴더 이름>'}</Text>
            <Text size="xs" c="dimmed">파일마다 {useConfigStore.getState().cfg.kind === 'pre' ? 'notes' : 'screens'}/&lt;파일 경로&gt;/note-rN.md, 실행 기록은 rounds/. AS-IS·TO-BE에는 쓰지 않습니다</Text>
          </div>
        )}
      </section>

      <section>
        <h3 className={classes.h}>설정</h3>
        <div className={classes.grid}>
          <Row label="AS-IS">{cfg.asis || '–'} <Text component="span" size="xs" c="dimmed">(읽기만)</Text></Row>
          {cfg.tobe && <Row label="TO-BE">{cfg.tobe} <Text component="span" size="xs" c="dimmed">(참고, 읽기만)</Text></Row>}
          {scanDirsOf(cfg).trim() && <Row label="분석할 폴더">{scanDirsOf(cfg)}</Row>}
          <Row label="하네스">{findPreset(cfg.preset)?.name ?? '직접 입력'}</Row>
          <Row label="LLM" strong>{model}{llm && <Text component="span" size="xs" c="dimmed" ml={6}>{llm.provider} · {llm.auth}</Text>}</Row>
          <Row label="실행">{conc > 1 ? `동시 ${conc}개` : '하나씩'} · 파일당 최대 {timeoutMin ? `${timeoutMin}분` : '무제한'}</Row>
          {plan.kind !== 'analyze' && <Row label="프로필">{cfg.useProfile ? `포함 · ${prof.state}` : '포함 안 함'}</Row>}
        </div>
      </section>

      <section>
        <h3 className={classes.h}>진행될 내용</h3>
        <ol className={classes.steps}>
          {steps(plan, conc).map((s, i) => <li key={i}>{s}</li>)}
        </ol>
        {plan.files.length > 0 && (
          <div className={classes.files}>
            {plan.files.slice(0, FILE_PREVIEW).map(f => <div key={f} className={classes.file}>{f}</div>)}
            {plan.files.length > FILE_PREVIEW && <Text size="xs" c="dimmed">외 {plan.files.length - FILE_PREVIEW}개</Text>}
          </div>
        )}
      </section>

      <section>
        <h3 className={classes.h}>예상 경과 시간</h3>
        <EstimateLine plan={plan} concurrency={conc} />
      </section>
    </Stack>
  );
}

/** 실행 확인 팝업 — 무언가 실행하기 직전에 한 번 */
export function RunConfirmModal() {
  const plan = useRunConfirmStore(s => s.plan);
  const answer = useRunConfirmStore(s => s.answer);

  const run = () => answer(true);

  return (
    <Modal
      opened={!!plan}
      onClose={() => answer(false)}
      size={560}
      title={plan && (
        <Group gap={8}>
          <Badge color={KIND_COLOR[plan.kind]} variant="light" tt="none">{planStep(plan)}</Badge>
          <Text fw={700}>{planTitle(plan)} 실행</Text>
        </Group>
      )}
    >
      {plan && (
        <Stack gap="md">
          {!!plan.warnings?.length && (
            <Alert color="orange" p="xs">
              <List size="sm" spacing={2}>
                {plan.warnings.map(w => <List.Item key={w}>{w}</List.Item>)}
              </List>
            </Alert>
          )}
          <PlanBody plan={plan} />
          <Group justify="flex-end" gap="xs" className={classes.footer}>
            <Button variant="default" onClick={() => answer(false)}>취소</Button>
            <Button color={KIND_COLOR[plan.kind]} onClick={run} data-autofocus>실행</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
