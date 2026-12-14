import { useState } from 'react';
import { ActionIcon, Anchor, Button, Group, Indicator, Loader, Menu, Progress, SegmentedControl, Text, TextInput } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { IconDots, IconPlayerPlay, IconSearch } from '@/components/icons';
import { jobCounts, useJobRunning, useJobStore } from '../job';
import { LEARN_RECOMMENDED, useLearnStore } from '../learn/learnStore';
import { useProfileStore, useProfileSync } from '../profile/profileStore';
import { FilesPanel, startAnalysis } from '../scan/FilesPanel';
import { isSecondary, useScanStore } from '../scan/scanStore';
import { useConfigStore } from '../config/configStore';
import { ApiPanel, useApiRows } from './ApiPanel';
import classes from './workspace.module.css';

type View = 'files' | 'apis';

/** 분석 대상(후공정: 조각 뺀 JSP 화면 · 전공정: 컨트롤러)과 그중 분석된 것, 아직 안 된 것(목록 순서) */
function useTargets() {
  const files = useScanStore(s => s.result?.files);
  const kind = useConfigStore(s => s.cfg.kind);
  const status = useLearnStore(s => s.status);
  const targets = (files ?? []).filter(f => !isSecondary(f, kind));
  const todo = targets.filter(f => !status?.files[f.rel]).map(f => f.rel);
  return { total: targets.length, done: targets.length - todo.length, todo };
}

/** 지금 실행 중인 작업 한 줄: 무엇을 · 몇 개 중 몇 개 · 로그 */
function Running() {
  const job = useJobStore(s => s.job);
  const curTask = useJobStore(s => s.curTask);
  const openRun = useUiStore(s => s.openRun);
  if (!job) return null;
  const c = jobCounts(job);
  const list = job.tasks.filter(t => t.status === 'running');
  const t = list.find(x => x.id === curTask) ?? list[0];
  const what = job.config.kind === 'analyze' ? '전체 구조 분석' : '분석';
  const who = t ? (t.role === 'merge' ? '종합' : t.file.split('/').pop()) : '준비 중';
  return (
    <Group gap="xs" wrap="nowrap" className={classes.running}>
      <Loader size={14} />
      <Text size="sm" fw={600} style={{ whiteSpace: 'nowrap' }}>{what} {c.finished}/{c.total}</Text>
      <Text size="sm" c="dimmed" ff="monospace" truncate="end" miw={0} title={t?.activity ?? undefined}>{who}{t?.activity ? ` · ${t.activity}` : ''}</Text>
      <Button size="compact-sm" variant="subtle" onClick={openRun} style={{ flex: 'none' }}>로그</Button>
    </Group>
  );
}

/** 맨 위 한 줄: 진행률 + 할 일 하나 (처음엔 전체 구조 분석, 그다음은 매일 "다음 N개 분석") */
function Hero() {
  useProfileSync();
  const kind = useConfigStore(s => s.cfg.kind);
  const info = useProfileStore(s => s.info);
  const analyze = useProfileStore(s => s.analyze);
  const profileStarting = useProfileStore(s => s.starting);
  const learnStarting = useLearnStore(s => s.starting);
  const pending = useLearnStore(s => s.status?.pending.length ?? 0);
  const openPanel = useUiStore(s => s.openPanel);
  const running = useJobRunning();
  const { total, done, todo } = useTargets();
  const apis = useApiRows().length;
  const unit = kind === 'pre' ? '컨트롤러' : '화면';
  const pct = total ? Math.round((done / total) * 100) : 0;
  const next = todo.slice(0, LEARN_RECOMMENDED);
  const needProfile = info !== null && !info.exists;

  return (
    <div className={classes.hero}>
      <div className={classes.heroText}>
        <Group gap={8} align="baseline" wrap="nowrap">
          <Text fz={28} fw={800} lh={1.1}>{done}<Text span fz={18} c="dimmed" fw={600}> / {total}</Text></Text>
          <Text size="sm" c="dimmed">{unit} 분석 · API {apis}개</Text>
        </Group>
        <Progress value={pct} size={6} radius="xl" color="violet" mt={8} maw={420} aria-label="분석 진행률" />
        {pending > 0 && (
          <Anchor component="button" size="xs" c="violet" mt={6} onClick={() => openPanel('rounds')}>
            프로필 개정안 {pending}개 검토 대기
          </Anchor>
        )}
      </div>
      <div className={classes.heroAction}>
        {running ? <Running /> : needProfile ? (
          <Button size="md" color="violet" loading={profileStarting} onClick={() => void analyze()}>
            전체 구조 분석 (처음 한 번)
          </Button>
        ) : (
          <Button
            size="md"
            color="violet"
            leftSection={<IconPlayerPlay size={16} fill="currentColor" />}
            loading={learnStarting}
            disabled={!next.length}
            onClick={() => startAnalysis(next)}
          >
            {next.length ? `다음 ${next.length}개 분석` : '모두 분석됨'}
          </Button>
        )}
      </div>
    </div>
  );
}

/** 가끔 쓰는 것은 메뉴 하나에 */
function MoreMenu() {
  const openPanel = useUiStore(s => s.openPanel);
  const openRun = useUiStore(s => s.openRun);
  const info = useProfileStore(s => s.info);
  const openView = useProfileStore(s => s.openView);
  const analyze = useProfileStore(s => s.analyze);
  const pending = useLearnStore(s => s.status?.pending.length ?? 0);
  const hasJob = useJobStore(s => !!s.job);
  const running = useJobRunning();
  return (
    <Menu position="bottom-end" width={220}>
      <Menu.Target>
        <Indicator disabled={!pending} color="violet" size={8} offset={4}>
          <ActionIcon variant="default" size="lg" aria-label="더 보기"><IconDots size={18} /></ActionIcon>
        </Indicator>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={() => openPanel('rounds')} rightSection={pending ? <Text size="xs" c="violet">{pending}</Text> : undefined}>분석 기록</Menu.Item>
        <Menu.Item disabled={!info?.exists && !info?.fingerprint} onClick={openView}>전체 구조 프로필</Menu.Item>
        <Menu.Item onClick={() => openPanel('archive')}>아카이브 (공통 API·SQL)</Menu.Item>
        <Menu.Item onClick={() => openPanel('output')}>결과 파일</Menu.Item>
        {hasJob && <Menu.Item onClick={openRun}>실행 로그</Menu.Item>}
        <Menu.Divider />
        <Menu.Item disabled={running} onClick={() => void analyze()}>전체 구조 다시 분석</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

/** 본문: 한 줄 현황 → [화면 | API] 표 하나 */
export function Workspace() {
  const kind = useConfigStore(s => s.cfg.kind);
  const filter = useScanStore(s => s.filter);
  const setFilter = useScanStore(s => s.setFilter);
  const { total } = useTargets();
  const apis = useApiRows().length;
  const [view, setView] = useState<View>('files');

  return (
    <div className={classes.page}>
      <Hero />
      <Group gap="sm" mb="sm" wrap="nowrap">
        <SegmentedControl
          value={view}
          onChange={v => setView(v as View)}
          data={[{ value: 'files', label: `${kind === 'pre' ? '컨트롤러' : '화면'} ${total}` }, { value: 'apis', label: `API ${apis}` }]}
          aria-label="보기"
        />
        <TextInput
          flex={1}
          maw={360}
          leftSection={<IconSearch size={14} />}
          placeholder={view === 'files' ? '파일 경로로 찾기' : '경로·기능·파일로 찾기'}
          value={filter}
          onChange={e => setFilter(e.currentTarget.value)}
          aria-label="찾기"
        />
        <Group ml="auto"><MoreMenu /></Group>
      </Group>
      {view === 'files' ? <FilesPanel /> : <ApiPanel />}
    </div>
  );
}
