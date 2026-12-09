import { useCallback, useMemo, useState } from 'react';
import { Alert, Badge, Button, Group, SegmentedControl, Stack, Text } from '@mantine/core';
import { useShallow } from 'zustand/react/shallow';
import { CheckField, HelpTip, ListPanel, TextField, Toolbar } from '@/components';
import { STEP_COLOR, useUiStore, type Step } from '@/app/uiStore';
import { storage } from '@/lib/storage';
import { toast } from '@/lib/notify';
import type { FileEntry, LearnStatus } from '@/api/types';
import { IconPlayerPlay } from '@/components/icons';
import { useJobRunning, useJobStore } from '../job';
import { LEARN_MAX, LEARN_RECOMMENDED, useLearnStore, useLearnSync } from '../learn/learnStore';
import { useProfileStore } from '../profile/profileStore';
import { filterFiles, isFragment, selectedFiles, useScanStore } from './scanStore';
import { FileRow } from './FileRow';
import { FileTree } from './FileTree';
import { allDirPaths, buildTree } from './buildFileTree';
import { codeStage, legacyBe, type CodeStage } from './codeStage';
import classes from './scan.module.css';

const EMPTY = new Set<string>();
type ViewMode = 'tree' | 'list';
type Filter = 'todo' | 'analyzed' | 'be' | 'confirmed' | 'fe' | 'all' | 'fragment';

/** 단계마다 목록 필터. 첫 번째가 그 단계에서 할 일(기본값) */
const FILTERS: Record<Step, { value: Filter; label: string }[]> = {
  analyze: [{ value: 'todo', label: '미분석' }, { value: 'analyzed', label: '분석됨' }, { value: 'all', label: '전체' }, { value: 'fragment', label: '조각' }],
  be: [{ value: 'todo', label: 'BE 전' }, { value: 'be', label: '삽입 대기' }, { value: 'confirmed', label: '삽입됨' }, { value: 'all', label: '전체' }, { value: 'fragment', label: '조각' }],
  fe: [{ value: 'todo', label: 'FE 대기' }, { value: 'fe', label: 'FE 완료' }, { value: 'be', label: 'BE 삽입 대기' }, { value: 'all', label: '전체' }],
};
const RUN_LABEL: Record<Step, string> = { analyze: '분석 실행', be: 'BE 실행', fe: 'FE 실행' };

const stageOf = (status: LearnStatus | null, rel: string): CodeStage => codeStage(status?.code?.[rel]);

function matches(f: FileEntry, filter: Filter, step: Step, status: LearnStatus | null) {
  if (filter === 'all') return true;
  if (filter === 'fragment') return isFragment(f);
  const st = stageOf(status, f.rel);
  const analyzed = !!status?.files[f.rel];
  if (filter === 'analyzed') return analyzed;
  if (filter === 'be') return st === 'be';
  if (filter === 'confirmed') return st === 'confirmed';
  if (filter === 'fe') return st === 'fe' || st === 'legacy';
  // 할 일 — include 조각은 그것을 쓰는 화면과 함께 읽으므로 빼고
  if (isFragment(f)) return false;
  if (step === 'analyze') return !analyzed;
  if (step === 'be') return st === 'none';
  return st === 'confirmed';
}

/** 이름(build·out·bin…) 때문에 건너뛴 폴더에 대상 파일이 있으면 알리고, 포함해서 다시 스캔할 수 있게 */
function SkippedDirsNotice() {
  const result = useScanStore(s => s.result);
  const scan = useScanStore(s => s.scan);
  const scanning = useScanStore(s => s.scanning);
  const skipped = result?.skippedDirs ?? [];
  const included = result?.includedDirs ?? [];
  if (!skipped.length && !included.length) return null;
  const total = skipped.reduce((n, d) => n + d.count, 0);
  return (
    <Alert color={skipped.length ? 'orange' : 'gray'} p="xs" mb="sm">
      <Stack gap={6}>
        {skipped.length > 0 && (
          <>
            <Text size="sm">
              빌드 결과물로 보고 건너뛴 폴더에 JSP {total}개가 있습니다. 업무 폴더라면 포함해서 다시 스캔하세요.
            </Text>
            <Group gap={4}>
              {skipped.map(d => <Badge key={d.rel} variant="default" tt="none" fw={400} ff="monospace">{d.rel}/ · {d.count}개</Badge>)}
            </Group>
          </>
        )}
        {included.length > 0 && (
          <Text size="xs" c="dimmed">포함해서 스캔한 폴더: <code>{included.join(', ')}</code></Text>
        )}
        <Group gap="xs">
          {skipped.length > 0 && (
            <Button size="compact-xs" variant="light" loading={scanning} onClick={() => scan([...included, ...skipped.map(d => d.rel)])}>
              포함해서 다시 스캔
            </Button>
          )}
          {included.length > 0 && (
            <Button size="compact-xs" variant="default" loading={scanning} onClick={() => scan([])}>
              포함한 폴더 빼고 다시 스캔
            </Button>
          )}
        </Group>
      </Stack>
    </Alert>
  );
}


/** 단계에 맞는 실행 전 주의 사항 — 실행 팝업에 보여 준다 */
function runWarnings(step: Step, files: string[], status: LearnStatus | null, fragments: number, profileExists: boolean): string[] {
  const w: string[] = [];
  if (step === 'analyze' && files.length > LEARN_RECOMMENDED) w.push(`한 번에 ${LEARN_RECOMMENDED}개 이하를 권장합니다. 많으면 종합(프로필 개정안) 품질이 떨어지고 검토하기 어렵습니다.`);
  if (step === 'be') {
    const unanalyzed = files.filter(f => !status?.files[f]).length;
    if (unanalyzed) w.push(`분석 노트가 없는 JSP ${unanalyzed}개는 전체 구조 프로필만 보고 작성합니다.`);
    const redo = files.filter(f => stageOf(status, f) !== 'none').length;
    if (redo) w.push(`이미 BE를 실행한 JSP ${redo}개가 있습니다. 다시 실행하면 새 묶음을 만들고 삽입 표시가 풀립니다. 새 묶음을 삽입한 뒤 FE도 다시 실행해야 할 수 있습니다.`);
  }
  if (step !== 'fe' && !profileExists) w.push('전체 구조 프로필이 없습니다. 분석 탭의 "전체 구조 분석"을 먼저 하면 더 정확합니다.');
  if (fragments) w.push(`include 조각 ${fragments}개가 들어 있습니다. 조각은 그것을 불러 쓰는 화면과 함께 읽으므로 보통 따로 돌릴 필요가 없습니다.`);
  if (status?.pending.length) w.push(`${status.pending.map(p => p.toUpperCase()).join(', ')}의 프로필 개정안이 승인 대기 중입니다. 승인 전이라 지금 프로필로 실행합니다.`);
  return w;
}

/** 왼쪽: 이 단계에서 할 JSP 목록. 행을 누르면 오른쪽에 상세, 체크한 것을 실행 */
export function FilesPanel() {
  useLearnSync();
  const { result, checked, filter, setFilter, setChecked, focus, setFocus } = useScanStore();
  const byPath = useScanStore(useShallow(filterFiles));
  const running = useJobRunning();
  const step = useUiStore(s => s.step);
  const status = useLearnStore(s => s.status);
  const starting = useLearnStore(s => s.starting);
  const confirmBe = useLearnStore(s => s.confirmBe);
  const openProject = useUiStore(s => s.openProject);
  // 단계마다 고른 필터를 따로 기억
  const [filters, setFilters] = useState<Record<Step, Filter>>({ analyze: 'todo', be: 'todo', fe: 'todo' });
  const badge = filters[step];
  const setBadge = (f: Filter) => setFilters(s => ({ ...s, [step]: f }));
  const [view, setViewState] = useState<ViewMode>(() => (storage.get<string>('fileView', 'tree') === 'list' ? 'list' : 'tree'));
  const setView = (v: ViewMode) => { storage.set('fileView', v); setViewState(v); };
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const color = STEP_COLOR[step];

  const visible = byPath.filter(f => matches(f, badge, step, status));
  const visibleChecked = visible.filter(f => checked.has(f.rel)).length;
  const tree = useMemo(() => buildTree(visible), [visible]);
  // 경로 필터를 쓰는 중이면 찾은 것이 다 보이게 모두 펼친다
  const effectiveCollapsed = filter.trim() ? EMPTY : collapsed;
  const toggleDir = useCallback((path: string) => setCollapsed(s => {
    const next = new Set(s);
    if (!next.delete(path)) next.add(path);
    return next;
  }), []);
  const renderFile = (f: FileEntry, label?: string, depth?: number) => (
    <FileRow
      key={f.rel}
      file={f}
      checked={checked.has(f.rel)}
      onToggle={setChecked}
      focused={focus === f.rel}
      onFocus={setFocus}
      analyzed={status?.files[f.rel]?.round}
      code={step === 'analyze' ? undefined : status?.code?.[f.rel]}
      label={label}
      depth={depth}
    />
  );
  const allOn = visible.length > 0 && visibleChecked === visible.length;
  const files = selectedFiles({ result, checked });
  // FE는 BE가 TO-BE에 들어간(삽입·확인) 파일만 실행한다. 나머지 선택은 실행 팝업에서 뺀다고 알린다
  const runFiles = step === 'fe' ? files.filter(r => !!status?.code?.[r]?.confirmed) : files;
  const skipped = files.length - runFiles.length;
  // 묶음 이전 방식으로 BE를 한 파일만 일괄 확인 (묶음은 파일마다 "묶음 확인"에서 삽입)
  const toConfirm = step === 'be' ? files.filter(r => stageOf(status, r) === 'be' && legacyBe(status?.code?.[r])) : [];
  const toUnconfirm = step === 'be' ? files.filter(r => stageOf(status, r) === 'confirmed' && legacyBe(status?.code?.[r])) : [];
  const n = runFiles.length;
  const tooMany = step === 'analyze' && n > LEARN_MAX;

  const run = () => startStep(step, files);

  const fragmentCount = result?.files.filter(isFragment).length ?? 0;

  return (
    <>
      <SkippedDirsNotice />
      <Toolbar wrap="nowrap">
        <Group gap={4} wrap="nowrap">
          <SegmentedControl size="xs" value={badge} onChange={v => setBadge(v as Filter)} data={FILTERS[step]} aria-label="목록 필터" />
          <HelpTip help="fileFilter" />
        </Group>
        <TextField mono flex={1} miw={120} placeholder="경로 필터 (예: board/)" value={filter} onChange={setFilter} />
      </Toolbar>
      <Group gap="xs" mb={6} justify="space-between" wrap="wrap">
        <Group gap={10}>
          <CheckField
            label="모두 선택"
            value={allOn}
            indeterminate={visibleChecked > 0 && !allOn}
            onChange={on => setChecked(visible.map(f => f.rel), on)}
          />
          <Group gap={4}>
            <SegmentedControl
              size="xs"
              value={view}
              onChange={v => setView(v as ViewMode)}
              data={[{ value: 'tree', label: '폴더별' }, { value: 'list', label: '목록' }]}
              aria-label="보기 방식"
            />
            {view === 'tree' && visible.length > 0 && (
              <>
                <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setCollapsed(new Set())}>모두 펼치기</Button>
                <Button size="compact-xs" variant="subtle" color="gray" disabled={!!filter.trim()} onClick={() => setCollapsed(new Set(allDirPaths(tree)))}>모두 접기</Button>
              </>
            )}
          </Group>
        </Group>
        <Text size="xs" c="dimmed">
          {result ? `보이는 ${visible.length} · 전체 JSP ${result.files.length}개${fragmentCount ? ` (조각 ${fragmentCount})` : ''}` : ''}
        </Text>
      </Group>
      <ListPanel
        className={classes.list}
        mah={{ base: '60vh', md: 'none' }}
        empty={
          !result ? (
            <Stack align="center" gap="xs">
              <Text size="sm" c="dimmed">아직 연 프로젝트가 없습니다</Text>
              <Button size="xs" onClick={openProject}>프로젝트 열기</Button>
            </Stack>
          ) : !visible.length && (result.files.length ? '이 필터에 맞는 JSP가 없습니다' : 'JSP가 없습니다')
        }
      >
        {view === 'tree' ? (
          <FileTree node={tree} checked={checked} collapsed={effectiveCollapsed} onToggleDir={toggleDir} onCheck={setChecked} renderFile={renderFile} />
        ) : (
          visible.map(f => renderFile(f))
        )}
      </ListPanel>
      <Group mt="sm" gap="xs" wrap="wrap">
        <Text size="sm" c={tooMany ? 'red' : undefined}>
          <b>{files.length}</b>개 선택
          <Text span size="xs" c="dimmed">
            {step === 'analyze' ? ` · 권장 1~${LEARN_RECOMMENDED}개, 최대 ${LEARN_MAX}개` : skipped ? ` · BE 삽입 전 ${skipped}개는 빼고 실행` : ''}
          </Text>
        </Text>
        {files.length > 0 && (
          <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setChecked(files, false)}>선택 해제</Button>
        )}
        <Toolbar.Spacer />
        {step === 'be' && toConfirm.length > 0 && (
          <Button size="xs" variant="light" color="teal" onClick={() => void confirmBe(toConfirm, true)} title="인계 문서와 backend를 확인했으면 누르세요. 확인된 JSP만 FE를 실행할 수 있습니다">
            BE 확인 ({toConfirm.length})
          </Button>
        )}
        {step === 'be' && toUnconfirm.length > 0 && (
          <Button size="xs" variant="subtle" color="gray" onClick={() => void confirmBe(toUnconfirm, false)}>확인 취소 ({toUnconfirm.length})</Button>
        )}
        <Button
          variant="filled"
          color={color}
          className={classes.runButton}
          leftSection={<IconPlayerPlay size={16} fill="currentColor" />}
          rightSection={<Badge size="md" variant="white" color={color} circle={n < 10}>{n}</Badge>}
          loading={starting}
          disabled={!n || running || tooMany}
          title={running ? '실행 중인 작업이 끝나면 누를 수 있습니다' : tooMany ? `분석은 한 번에 ${LEARN_MAX}개까지` : step === 'fe' && !n && files.length ? '고른 JSP 중 BE 묶음을 삽입한 것이 없습니다' : !n ? '왼쪽 체크박스로 JSP를 고르세요' : undefined}
          onClick={run}
        >
          {RUN_LABEL[step]}
        </Button>
      </Group>
    </>
  );
}

/**
 * 이 단계로 files 를 실행: FE는 BE를 삽입한 것만 남기고, 주의 사항을 모아 실행 팝업으로 넘긴다
 * (목록의 실행 버튼과 오른쪽 상세의 "이 JSP만" 버튼이 같이 쓴다)
 */
export function startStep(step: Step, files: string[]) {
  const status = useLearnStore.getState().status;
  const result = useScanStore.getState().result;
  const fragments = new Set(result?.files.filter(isFragment).map(f => f.rel));
  const runFiles = step === 'fe' ? files.filter(r => !!status?.code?.[r]?.confirmed) : files;
  const skipped = files.length - runFiles.length;
  if (!runFiles.length) return void toast(step === 'fe' ? 'BE 묶음을 TO-BE에 삽입한 JSP가 없습니다' : '실행할 JSP를 고르세요');
  const warnings = runWarnings(step, runFiles, status, runFiles.filter(r => fragments.has(r)).length, !!useProfileStore.getState().info?.exists);
  if (skipped) warnings.unshift(`고른 JSP 중 ${skipped}개는 아직 BE 묶음을 삽입하기 전이라 뺍니다. BE 작성 탭에서 "묶음 확인"을 눌러 TO-BE에 삽입하세요.`);
  if (step === 'analyze') void useLearnStore.getState().start(runFiles, warnings);
  else void useJobStore.getState().start(runFiles, step, warnings);
}
