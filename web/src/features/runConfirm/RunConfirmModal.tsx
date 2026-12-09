import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Anchor, Badge, Button, Code, Group, List, Loader, Modal, ScrollArea, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import type { JobKind, ScreenHint } from '@/api/types';
import { screenOf, useConfigStore, runOptions, withScreen, type HarnessConfig } from '../config/configStore';
import { findPreset } from '../config/presets';
import { useClaudeLlmStore } from '../llm/llmStore';
import { profileSummary, useProfileStore } from '../profile/profileStore';
import { useLearnStore } from '../learn/learnStore';
import { formatDuration, planTotal, useEstimate } from './estimate';
import { useRunConfirmStore, type RunPlan } from './runConfirmStore';
import classes from './runConfirm.module.css';

export const KIND_LABEL: Record<JobKind, string> = { analyze: '전체 구조 분석', learn: 'JSP 분석', migrate: '코드 작성' };
export const KIND_COLOR: Record<JobKind, string> = { analyze: 'violet', learn: 'violet', migrate: 'blue' };

/** 제목 앞 배지: 화면의 단계 탭과 같은 이름 */
const planStep = (p: RunPlan) =>
  p.kind === 'migrate' ? (p.phase === 'fe' ? '3단계' : '2단계') : p.kind === 'learn' ? '1단계' : '전체 구조';

const planTitle = (p: RunPlan) =>
  p.kind === 'migrate' ? `${p.phase === 'fe' ? 'FE' : 'BE'} 작성`
    : p.kind === 'learn' ? (p.files.length ? 'JSP 분석' : `${p.round?.toUpperCase() ?? ''} 종합만 다시`)
      : '전체 구조 분석';

/** 진행될 단계 — 사람이 읽는 순서 그대로 */
function steps(p: RunPlan, c: HarnessConfig, concurrency: number): string[] {
  const par = concurrency > 1 ? `동시에 ${concurrency}개씩` : '하나씩 차례로';
  if (p.kind === 'analyze') return [
    '콘솔이 AS-IS 코드의 지문(import·상속·XML·URL 등)을 뽑습니다',
    '하네스가 지문과 샘플 JSP를 따라가 보고 프레임워크 프로필을 씁니다',
    '콘솔이 섹션 형식·인용한 파일이 실제로 있는지 검증합니다',
  ];
  if (p.kind === 'learn') return p.files.length ? [
    `JSP ${p.files.length}개를 ${par} 끝까지 따라가 JSP마다 분석 노트를 씁니다`,
    '통과한 노트를 종합해 전체 구조 프로필 개정안·분석 요약을 씁니다',
    '끝나면 승인 대기 — "분석 기록"에서 승인해야 프로필이 바뀝니다',
  ] : ['이 라운드에서 통과한 노트로 종합만 다시 실행합니다', '끝나면 승인 대기'];
  return p.phase === 'fe' ? [
    `TO-BE에 삽입한 backend와 BE 인계 문서를 보고 JSP ${p.files.length}개의 frontend를 ${par} 작성합니다`,
    c.feVerify ? `파일마다 검증 명령을 실행합니다: ${c.feVerify}` : '검증 명령 없음',
  ] : [
    `TO-BE를 읽어 구조를 맞추고, JSP ${p.files.length}개마다 backend 묶음(Controller·Service·Mapper·XML·DTO)·BE 인계 문서·API 목록을 ${par} 만듭니다 — TO-BE에는 쓰지 않습니다`,
    '끝나면 "묶음 확인"에서 API마다 코드를 보고 API ID를 넣은 뒤 TO-BE에 삽입합니다 — 삽입해야 FE를 실행할 수 있습니다',
    c.verify ? `검증 명령은 삽입할 때 TO-BE에서 실행합니다: ${c.verify}` : '검증 명령 없음 (삽입 팝업에서 넣을 수 있음)',
  ];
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
  const { data, loading, error } = useEstimate({ kind: plan.kind, phase: plan.phase, command, llm });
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
        ) : plan.kind === 'learn' ? (
          <div className={classes.tobe}>
            <Text size="xs" fw={700} c="dimmed">분석 결과 폴더 (이 콘솔 안, AS-IS별)</Text>
            <Text className={classes.tobePath}>{learnDir || '.profiles/<AS-IS별>'}</Text>
            <Text size="xs" c="dimmed">JSP마다 screens/&lt;JSP 경로&gt;/note-rN.md, 실행 기록은 rounds/. AS-IS·TO-BE에는 쓰지 않습니다</Text>
          </div>
        ) : (
          <div className={classes.tobe}>
            <Text size="xs" fw={700} c="dimmed">{plan.phase === 'fe' ? 'TO-BE 출력 루트' : 'TO-BE (읽기 전용 — 구조 분석·삽입 대상)'}</Text>
            <Text className={classes.tobePath}>{cfg.tobe}</Text>
            <Text size="xs" c="dimmed">
              {plan.phase === 'fe' ? '이 아래 frontend/ 에 파일을 만들거나 고칩니다' : `실행 중에는 읽기만 합니다. 묶음은 이 콘솔의 ${learnDir || '.profiles/<AS-IS별>'}/screens/<JSP 경로>/be/bN/ 에 만들고, 확인 뒤 삽입할 때 TO-BE backend/ 와 .harness/screens/<JSP 경로>/handoff.md 에 들어갑니다`}
            </Text>
          </div>
        )}
      </section>

      <section>
        <h3 className={classes.h}>설정</h3>
        <div className={classes.grid}>
          <Row label="AS-IS">{cfg.asis || '–'} <Text component="span" size="xs" c="dimmed">(읽기만)</Text></Row>
          {cfg.scanDirs.trim() && <Row label="스캔 대상">{cfg.scanDirs}</Row>}
          <Row label="하네스">{findPreset(cfg.preset)?.name ?? '직접 입력'}</Row>
          <Row label="LLM" strong>{model}{llm && <Text component="span" size="xs" c="dimmed" ml={6}>{llm.provider} · {llm.auth}</Text>}</Row>
          <Row label="실행">{conc > 1 ? `동시 ${conc}개` : '하나씩'} · 파일당 최대 {timeoutMin ? `${timeoutMin}분` : '무제한'}</Row>
          {plan.kind !== 'analyze' && <Row label="프로필">{cfg.useProfile ? `포함 · ${prof.state}` : '포함 안 함'}</Row>}
        </div>
      </section>

      <section>
        <h3 className={classes.h}>진행될 내용</h3>
        <ol className={classes.steps}>
          {steps(plan, cfg, conc).map((s, i) => <li key={i}>{s}</li>)}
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

/** BE·FE 실행 때만 묻는 입력: 기준 구현(비었으면 펼쳐 둠), JSP마다 퍼블리싱 화면(빈칸은 인계 문서·분석 노트의 후보로 채움) */
interface RunInputs {
  reference: string;
  screens: Record<string, string>;
}

function InputsSection({ plan, value, onChange, hints }: { plan: RunPlan; value: RunInputs; onChange: (v: RunInputs) => void; hints: Record<string, ScreenHint> }) {
  const saved = useConfigStore(s => s.cfg.reference);
  const [editRef, setEditRef] = useState(!saved.trim());
  const lines = value.reference.split(/\r?\n/).filter(l => l.trim()).length;
  const empty = plan.files.filter(f => !value.screens[f]?.trim()).length;
  return (
    <section>
      <h3 className={classes.h}>이번 실행에 쓸 입력</h3>
      <Stack gap="sm">
        <div>
          <Group gap={6} justify="space-between">
            <Text size="sm" fw={600}>기준 구현 <Text span size="xs" c="dimmed" fw={400}>모방할 TO-BE 파일 (역할: 경로, 줄마다)</Text></Text>
            {!editRef && <Anchor size="xs" component="button" onClick={() => setEditRef(true)}>고치기</Anchor>}
          </Group>
          {editRef ? (
            <Textarea
              mt={4}
              autosize
              minRows={3}
              maxRows={8}
              ff="monospace"
              size="xs"
              placeholder={'Controller: backend/src/main/java/com/acme/sal/SalController.java\n화면 model: frontend/src/pages/sal-list/model/useSalList.ts\n비우면 하네스가 규칙대로 찾습니다'}
              value={value.reference}
              onChange={e => onChange({ ...value, reference: e.currentTarget.value })}
            />
          ) : (
            <Text size="xs" c="dimmed">{lines}줄 — 저장된 것을 씁니다</Text>
          )}
        </div>
        <div>
          <Text size="sm" fw={600}>
            퍼블리싱 화면 <Text span size="xs" c="dimmed" fw={400}>JSP마다 대응하는 TO-BE 화면. 빈칸은 하네스가 찾습니다{empty ? ` (빈칸 ${empty}개)` : ''}</Text>
          </Text>
          <ScrollArea.Autosize mah={240} mt={4} type="auto">
            <Stack gap={4} pr="xs">
              {plan.files.map(f => {
                const h = hints[f];
                const fromHint = !!h && value.screens[f] === h.path;
                return (
                  <Group key={f} gap={6} wrap="nowrap" align="center">
                    <Text size="xs" ff="monospace" w="42%" truncate="start" title={f} style={{ flex: 'none' }}>{f}</Text>
                    <TextInput
                      size="xs"
                      ff="monospace"
                      flex={1}
                      placeholder="비우면 하네스가 찾습니다"
                      value={value.screens[f] ?? ''}
                      onChange={e => onChange({ ...value, screens: { ...value.screens, [f]: e.currentTarget.value } })}
                      rightSectionWidth={fromHint ? 76 : undefined}
                      rightSection={fromHint ? <Badge size="xs" variant="light" color="gray" tt="none">{h.from === 'handoff' ? '인계 문서' : '분석 노트'}</Badge> : undefined}
                    />
                  </Group>
                );
              })}
            </Stack>
          </ScrollArea.Autosize>
        </div>
      </Stack>
    </section>
  );
}

/** 실행 확인 팝업 — 무언가 실행하기 직전에 한 번. 그 단계에 필요한 것만 여기서 묻는다 */
export function RunConfirmModal() {
  const plan = useRunConfirmStore(s => s.plan);
  const answer = useRunConfirmStore(s => s.answer);
  const asks = plan?.kind === 'migrate';
  const [inputs, setInputs] = useState<RunInputs>({ reference: '', screens: {} });
  const [hints, setHints] = useState<Record<string, ScreenHint>>({});

  // 팝업이 열릴 때 저장된 값으로 채우고, 빈 퍼블리싱 화면은 후보로 채운다
  useEffect(() => {
    if (!plan || plan.kind !== 'migrate') return;
    const { cfg } = useConfigStore.getState();
    const screens = Object.fromEntries(plan.files.map(f => [f, screenOf(cfg.screenMap, f)]));
    setInputs({ reference: cfg.reference, screens });
    setHints({});
    let alive = true;
    harnessApi.screenHints(cfg.asis, cfg.tobe, plan.files).then(h => {
      if (!alive) return;
      setHints(h);
      setInputs(v => ({ ...v, screens: Object.fromEntries(plan.files.map(f => [f, v.screens[f]?.trim() ? v.screens[f] : h[f]?.path ?? ''])) }));
    }).catch(() => {});
    return () => { alive = false; };
  }, [plan]);

  const run = () => {
    if (asks && plan) {
      // 물어본 값은 저장해 두고 다음에도 쓴다 (설정 › 컨텍스트·규칙에서도 보인다)
      const { cfg, update } = useConfigStore.getState();
      const screenMap = plan.files.reduce((m, f) => (inputs.screens[f] ?? '') !== screenOf(m, f) ? withScreen(m, f, inputs.screens[f] ?? '') : m, cfg.screenMap);
      update({ reference: inputs.reference, screenMap });
    }
    answer(true);
  };

  return (
    <Modal
      opened={!!plan}
      onClose={() => answer(false)}
      size={asks ? 720 : 560}
      title={plan && (
        <Group gap={8}>
          <Badge color={plan.kind === 'migrate' && plan.phase === 'fe' ? 'teal' : KIND_COLOR[plan.kind]} variant="light" tt="none">{planStep(plan)}</Badge>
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
          {asks && <InputsSection plan={plan} value={inputs} onChange={setInputs} hints={hints} />}
          <PlanBody plan={plan} />
          <Group justify="flex-end" gap="xs" className={classes.footer}>
            <Button variant="default" onClick={() => answer(false)}>취소</Button>
            <Button color={plan.kind === 'migrate' && plan.phase === 'fe' ? 'teal' : KIND_COLOR[plan.kind]} onClick={run} data-autofocus>실행</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
