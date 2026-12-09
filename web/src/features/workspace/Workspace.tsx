import { Fragment, type CSSProperties } from 'react';
import { Badge, Button, Divider, Group, Text } from '@mantine/core';
import { STEP_COLOR, STEP_LABEL, STEPS, useUiStore, type Step } from '@/app/uiStore';
import { HelpTip } from '@/components';
import { IconChevronRight, IconFileSearch, IconScan } from '@/components/icons';
import { useJobRunning, useJobStore } from '../job';
import { useLearnStore } from '../learn/learnStore';
import { profileSummary, useProfileStore, useProfileSync } from '../profile/profileStore';
import { codeStage } from '../scan/codeStage';
import { FilesPanel } from '../scan/FilesPanel';
import { isFragment, useScanStore } from '../scan/scanStore';
import { useConfigStore } from '../config/configStore';
import { FileDetail } from './FileDetail';
import classes from './workspace.module.css';

const NONE: string[] = [];

/** 단계별 진행: 화면(조각 뺀 JSP) 중 몇 개가 그 단계를 마쳤는지 */
function useProgress() {
  const files = useScanStore(s => s.result?.files);
  const status = useLearnStore(s => s.status);
  const screens = (files ?? []).filter(f => !isFragment(f));
  const count = (fn: (rel: string) => boolean) => screens.filter(f => fn(f.rel)).length;
  const st = (rel: string) => codeStage(status?.code?.[rel]);
  return {
    total: screens.length,
    analyze: count(r => !!status?.files[r]),
    be: count(r => st(r) !== 'none'),
    waiting: count(r => st(r) === 'be'),
    fe: count(r => st(r) === 'fe' || st(r) === 'legacy'),
    ready: count(r => st(r) === 'confirmed'),
  };
}

const STEP_HINT: Record<Step, string> = {
  analyze: 'JSP를 끝까지 따라가 분석 노트를 씁니다',
  be: 'TO-BE를 분석해 backend 묶음(Controller·Service·Mapper·XML·DTO)과 BE 인계 문서를 만들고, 확인 뒤 TO-BE에 삽입합니다',
  fe: 'BE를 TO-BE에 삽입한 JSP의 frontend를 씁니다',
};

function StepBar() {
  const step = useUiStore(s => s.step);
  const setStep = useUiStore(s => s.setStep);
  const p = useProgress();
  const sub: Record<Step, string> = {
    analyze: `분석됨 ${p.analyze} / ${p.total}`,
    be: `BE 완료 ${p.be} / ${p.total}${p.waiting ? ` · 삽입 대기 ${p.waiting}` : ''}`,
    fe: `FE 완료 ${p.fe} / ${p.total}${p.ready ? ` · 실행 가능 ${p.ready}` : ''}`,
  };
  return (
    <div className={classes.stepBar} role="tablist" aria-label="작업 단계">
      {STEPS.map((s, i) => (
        <Fragment key={s}>
          {i > 0 && <IconChevronRight size={16} className={classes.arrow} />}
          <button
            type="button"
            role="tab"
            aria-selected={step === s}
            className={classes.step}
            data-active={step === s || undefined}
            title={STEP_HINT[s]}
            style={{ '--step-color': `var(--mantine-color-${STEP_COLOR[s]}-filled)`, '--step-bg': `var(--mantine-color-${STEP_COLOR[s]}-light)` } as CSSProperties}
            onClick={() => {
              if (s === step) return;
              // 단계마다 할 일이 다르니 고른 것은 비운다 (다른 단계 필터에 가려진 파일이 실행되지 않게)
              const { checked, setChecked } = useScanStore.getState();
              setChecked([...checked], false);
              setStep(s);
            }}
          >
            <span className={classes.stepNo}>{i + 1}단계</span>
            <span className={classes.stepName}>{STEP_LABEL[s]}</span>
            <span className={classes.stepSub}>{sub[s]}</span>
          </button>
        </Fragment>
      ))}
      <HelpTip help="steps" />
    </div>
  );
}

/** 단계마다 그 단계에서만 쓰는 도구 */
function StepTools() {
  useProfileSync();
  const step = useUiStore(s => s.step);
  const openPanel = useUiStore(s => s.openPanel);
  const openRun = useUiStore(s => s.openRun);
  const openSettings = useUiStore(s => s.openSettings);
  const info = useProfileStore(s => s.info);
  const analyze = useProfileStore(s => s.analyze);
  const starting = useProfileStore(s => s.starting);
  const openView = useProfileStore(s => s.openView);
  const asis = useConfigStore(s => s.cfg.asis);
  const reference = useConfigStore(s => s.cfg.reference);
  const pending = useLearnStore(s => s.status?.pending) ?? NONE;
  const rounds = useLearnStore(s => s.status?.rounds ?? 0);
  const hasJob = useJobStore(s => !!s.job);
  const running = useJobRunning();
  const sum = profileSummary(info, asis);
  const mark = sum.ok === null ? '' : sum.ok ? '✔ ' : '⚠ ';
  const refLines = reference.split(/\r?\n/).filter(l => l.trim()).length;

  return (
    <div className={classes.tools}>
      {step === 'analyze' ? (
        <>
          <Text size="sm" fw={600}>전체 구조</Text>
          <Text size="sm" c={sum.ok === false ? 'orange' : 'dimmed'} title={sum.hint}>{mark}{sum.state === '없음' ? '아직 분석 안 함' : sum.state}</Text>
          <Button size="xs" variant="light" color="violet" leftSection={<IconScan size={14} />} loading={starting} disabled={running} onClick={() => void analyze()}>
            {info?.exists ? '다시 분석' : '전체 구조 분석'}
          </Button>
          <Button size="xs" variant="default" leftSection={<IconFileSearch size={14} />} disabled={!info?.exists && !info?.fingerprint} onClick={openView}>프로필 보기</Button>
          <HelpTip help="analyze" />
          <Divider orientation="vertical" />
          <Button size="xs" variant="default" onClick={() => openPanel('rounds')} rightSection={pending.length ? <Badge size="xs" color="violet" circle>{pending.length}</Badge> : undefined}>
            분석 기록{rounds ? ` (${rounds})` : ''}
          </Button>
          {pending.length > 0 && <Text size="xs" c="violet">{pending.map(p => p.toUpperCase()).join(', ')} 프로필 개정안 승인 대기</Text>}
        </>
      ) : (
        <>
          <Text size="sm" fw={600}>기준 구현</Text>
          <Text size="sm" c="dimmed">{refLines ? `${refLines}줄` : '없음 — 실행할 때 물어봅니다'}</Text>
          <Button size="xs" variant="default" onClick={() => openSettings('context')}>고치기</Button>
          <Divider orientation="vertical" />
          <Button size="xs" variant="default" onClick={() => openPanel('output')}>결과 파일</Button>
        </>
      )}
      <Group gap={6} ml="auto">
        <Button size="xs" variant="subtle" onClick={() => openPanel('done')}>완료 목록</Button>
        <Button size="xs" variant="subtle" onClick={() => openPanel('archive')}>아카이브</Button>
        {hasJob && <Button size="xs" variant="subtle" onClick={openRun}>실행 로그</Button>}
      </Group>
    </div>
  );
}

/** 본문: 단계 탭 → 단계 도구 → 왼쪽 JSP 목록 / 오른쪽 상세 */
export function Workspace() {
  return (
    <div className={classes.page}>
      <StepBar />
      <StepTools />
      <div className={classes.body}>
        <div className={classes.left}><FilesPanel /></div>
        <div className={classes.right}><FileDetail /></div>
      </div>
    </div>
  );
}
