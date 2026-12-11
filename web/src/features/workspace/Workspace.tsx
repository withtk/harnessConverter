import { Badge, Button, Divider, Group, Text } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { HelpTip } from '@/components';
import { IconBook, IconCheck, IconFile, IconFileSearch, IconFolder, IconScan } from '@/components/icons';
import { LiveLog, useJobRunning, useJobStore } from '../job';
import { useLearnStore } from '../learn/learnStore';
import { profileSummary, useProfileStore, useProfileSync } from '../profile/profileStore';
import { FilesPanel } from '../scan/FilesPanel';
import { isSecondary, useScanStore } from '../scan/scanStore';
import { useConfigStore } from '../config/configStore';
import { FileDetail } from './FileDetail';
import classes from './workspace.module.css';

const NONE: string[] = [];

/** 분석할 파일(후공정: 조각 뺀 JSP, 전공정: 진입점 소스) 중 몇 개를 분석했는지 */
function useProgress() {
  const files = useScanStore(s => s.result?.files);
  const kind = useConfigStore(s => s.cfg.kind);
  const status = useLearnStore(s => s.status);
  const all = files ?? [];
  const screens = all.filter(f => !isSecondary(f, kind, all));
  return { total: screens.length, analyzed: screens.filter(f => !!status?.files[f.rel]).length };
}

/** 분석 도구: 전체 구조(프로필) · 분석 기록 · 진행 · 팝업들 */
function Tools() {
  useProfileSync();
  const openPanel = useUiStore(s => s.openPanel);
  const openRun = useUiStore(s => s.openRun);
  const info = useProfileStore(s => s.info);
  const analyze = useProfileStore(s => s.analyze);
  const starting = useProfileStore(s => s.starting);
  const openView = useProfileStore(s => s.openView);
  const asis = useConfigStore(s => s.cfg.asis);
  const kind = useConfigStore(s => s.cfg.kind);
  const pending = useLearnStore(s => s.status?.pending) ?? NONE;
  const rounds = useLearnStore(s => s.status?.rounds ?? 0);
  const hasJob = useJobStore(s => !!s.job);
  const running = useJobRunning();
  const p = useProgress();
  const sum = profileSummary(info, asis);
  const mark = sum.ok === null ? '' : sum.ok ? '✔ ' : '⚠ ';

  return (
    <div className={classes.tools}>
      <Text size="sm" fw={600}>전체 구조</Text>
      <Text size="sm" c={sum.ok === false ? 'orange' : 'dimmed'} title={sum.hint}>{mark}{sum.state === '없음' ? '아직 분석 안 함' : sum.state}</Text>
      <Button size="xs" variant="filled" color="violet" leftSection={<IconScan size={14} />} loading={starting} disabled={running} onClick={() => void analyze()}>
        {info?.exists ? '다시 분석' : '전체 구조 분석'}
      </Button>
      <Button size="xs" variant="default" leftSection={<IconFileSearch size={14} />} disabled={!info?.exists && !info?.fingerprint} onClick={openView}>프로필 보기</Button>
      <HelpTip help="analyze" />
      <Divider orientation="vertical" />
      <Text size="sm" c="dimmed" title={kind === 'pre' ? '진입점 소스 중 분석 노트가 있는 것' : 'include 조각을 뺀 JSP 중 분석 노트가 있는 것'}>분석됨 {p.analyzed} / {p.total}</Text>
      <Button size="xs" variant="default" onClick={() => openPanel('rounds')} rightSection={pending.length ? <Badge size="xs" color="violet" circle>{pending.length}</Badge> : undefined}>
        분석 기록{rounds ? ` (${rounds})` : ''}
      </Button>
      {pending.length > 0 && <Text size="xs" c="violet">{pending.map(x => x.toUpperCase()).join(', ')} 프로필 개정안 승인 대기</Text>}
      <HelpTip help="steps" />
      <Group gap={6} ml="auto">
        <Button size="xs" variant="default" leftSection={<IconCheck size={14} />} onClick={() => openPanel('done')}>완료 목록</Button>
        <Button size="xs" variant="default" leftSection={<IconBook size={14} />} onClick={() => openPanel('archive')}>아카이브</Button>
        <Button size="xs" variant="default" leftSection={<IconFolder size={14} />} onClick={() => openPanel('output')}>결과 파일</Button>
        {hasJob && <Button size="xs" variant="default" leftSection={<IconFile size={14} />} onClick={openRun}>실행 로그</Button>}
      </Group>
    </div>
  );
}

/** 본문: 분석 도구 → (실행 중이면 실시간 로그) → 왼쪽 JSP 목록 / 오른쪽 상세 */
export function Workspace() {
  return (
    <div className={classes.page}>
      <Tools />
      <LiveLog />
      <div className={classes.body}>
        <div className={classes.left}><FilesPanel /></div>
        <div className={classes.right}><FileDetail /></div>
      </div>
    </div>
  );
}
