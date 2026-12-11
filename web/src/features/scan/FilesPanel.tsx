import { useCallback, useMemo, useState } from 'react';
import { Alert, Badge, Button, Group, SegmentedControl, Stack, Text } from '@mantine/core';
import { useShallow } from 'zustand/react/shallow';
import { CheckField, HelpTip, ListPanel, TextField, Toolbar } from '@/components';
import { useUiStore } from '@/app/uiStore';
import { storage } from '@/lib/storage';
import { toast } from '@/lib/notify';
import type { AsisKind, FileEntry, LearnStatus, ScanResult } from '@/api/types';
import { IconPlayerPlay } from '@/components/icons';
import { useJobRunning } from '../job';
import { LEARN_MAX, LEARN_RECOMMENDED, useLearnStore, useLearnSync } from '../learn/learnStore';
import { useProfileStore } from '../profile/profileStore';
import { useConfigStore } from '../config/configStore';
import { filterFiles, isEntry, isSecondary, selectedFiles, useScanStore } from './scanStore';
import { FileRow } from './FileRow';
import { FileTree } from './FileTree';
import { allDirPaths, buildTree } from './buildFileTree';
import classes from './scan.module.css';

const EMPTY = new Set<string>();
type ViewMode = 'tree' | 'list';
type Filter = 'todo' | 'analyzed' | 'all' | 'secondary';

/** 목록 필터. 첫 번째가 할 일(기본값). 넷째는 종류마다: 후공정 = include 조각, 전공정 = 진입점이 아닌 내부 클래스 */
const filtersFor = (kind: AsisKind | ''): { value: Filter; label: string }[] =>
  [{ value: 'todo', label: '미분석' }, { value: 'analyzed', label: '분석됨' }, { value: 'all', label: '전체' }, { value: 'secondary', label: kind === 'pre' ? '내부' : '조각' }];
const COLOR = 'violet';

function matches(f: FileEntry, filter: Filter, status: LearnStatus | null, kind: AsisKind | '', all: FileEntry[]) {
  if (filter === 'all') return true;
  if (filter === 'secondary') return isSecondary(f, kind, all);
  const analyzed = !!status?.files[f.rel];
  if (filter === 'analyzed') return analyzed;
  // 할 일 — 후공정 include 조각은 그것을 쓰는 화면과, 전공정 내부 클래스는 그것을 부르는 진입점과 함께 읽으므로 빼고
  return !isSecondary(f, kind, all) && !analyzed;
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
              빌드 결과물로 보고 건너뛴 폴더에 대상 파일 {total}개가 있습니다. 업무 폴더라면 포함해서 다시 스캔하세요.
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


/** 실행 전 주의 사항 — 실행 팝업에 보여 준다 */
function runWarnings(files: string[], status: LearnStatus | null, secondary: number, kind: AsisKind | '', profileExists: boolean): string[] {
  const w: string[] = [];
  if (files.length > LEARN_RECOMMENDED) w.push(`한 번에 ${LEARN_RECOMMENDED}개 이하를 권장합니다. 많으면 종합(프로필 개정안) 품질이 떨어지고 검토하기 어렵습니다.`);
  if (!profileExists) w.push('전체 구조 프로필이 없습니다. 위의 "전체 구조 분석"을 먼저 하면 더 정확합니다.');
  if (secondary) w.push(kind === 'pre'
    ? `진입점(라우트·EventBus 수신)이 없는 내부 소스 ${secondary}개가 들어 있습니다. 내부 소스는 그것을 부르는 진입점과 함께 읽으므로 보통 따로 돌릴 필요가 없습니다.`
    : `include 조각 ${secondary}개가 들어 있습니다. 조각은 그것을 불러 쓰는 화면과 함께 읽으므로 보통 따로 돌릴 필요가 없습니다.`);
  if (status?.pending.length) w.push(`${status.pending.map(p => p.toUpperCase()).join(', ')}의 프로필 개정안이 승인 대기 중입니다. 승인 전이라 지금 프로필로 실행합니다.`);
  return w;
}

/** 전공정인데 프로필(8. 진입점 파일)이 아직 없을 때: 목록 대신 전체 구조 분석을 권한다 */
function NeedProfile({ result }: { result: ScanResult }) {
  const analyze = useProfileStore(s => s.analyze);
  const starting = useProfileStore(s => s.starting);
  const running = useJobRunning();
  return (
    <Stack align="center" gap="xs" maw={360} mx="auto" ta="center">
      <Text size="sm">
        {result.needProfile === 'missing' ? '전공정은 전체 구조 분석(프로필)을 먼저 합니다.' : '프로필에 "8. 진입점 파일"이 없습니다.'}
      </Text>
      <Text size="xs" c="dimmed">
        프로필이 이 레포의 진입점 파일(라우트·EventBus 수신을 처리하는 소스)을 뽑아 두면, 그 목록이 분석할 파일 목록이 됩니다. 지금 찾은 .java {result.javaFiles ?? 0}개
      </Text>
      <Button size="xs" loading={starting} disabled={running} onClick={() => void analyze()}>
        {result.needProfile === 'missing' ? '전체 구조 분석' : '전체 구조 다시 분석'}
      </Button>
    </Stack>
  );
}

/** 왼쪽: 파일 목록 (후공정 JSP · 전공정 .java). 행을 누르면 오른쪽에 상세, 체크한 것을 분석 */
export function FilesPanel() {
  useLearnSync();
  const { result, checked, filter, setFilter, setChecked, focus, setFocus } = useScanStore();
  const byPath = useScanStore(useShallow(filterFiles));
  const running = useJobRunning();
  const status = useLearnStore(s => s.status);
  const starting = useLearnStore(s => s.starting);
  const openProject = useUiStore(s => s.openProject);
  const kind = useConfigStore(s => s.cfg.kind);
  const [badge, setBadge] = useState<Filter>('todo');
  const [view, setViewState] = useState<ViewMode>(() => (storage.get<string>('fileView', 'tree') === 'list' ? 'list' : 'tree'));
  const setView = (v: ViewMode) => { storage.set('fileView', v); setViewState(v); };
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const color = COLOR;

  const all = result?.files ?? [];
  const visible = byPath.filter(f => matches(f, badge, status, kind, all));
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
      label={label}
      depth={depth}
    />
  );
  const allOn = visible.length > 0 && visibleChecked === visible.length;
  const files = selectedFiles({ result, checked });
  const n = files.length;
  const tooMany = n > LEARN_MAX;

  const run = () => startAnalysis(files);

  const secondaryCount = all.filter(f => isSecondary(f, kind, all)).length;
  const entryCount = kind === 'pre' ? all.filter(isEntry).length : 0;

  return (
    <>
      <SkippedDirsNotice />
      <Toolbar wrap="nowrap">
        <Group gap={4} wrap="nowrap">
          <SegmentedControl size="xs" value={badge} onChange={v => setBadge(v as Filter)} data={filtersFor(kind)} aria-label="목록 필터" />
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
          {result ? `보이는 ${visible.length} · 전체 ${result.files.length}개${result.exts ? ` (${result.exts})` : ''}${kind === 'pre' ? ` (진입점 ${entryCount} · 내부 ${secondaryCount})` : secondaryCount ? ` (조각 ${secondaryCount})` : ''}` : ''}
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
          ) : result.needProfile ? (
            <NeedProfile result={result} />
          ) : !visible.length && (result.files.length ? '이 필터에 맞는 파일이 없습니다' : '대상 파일이 없습니다')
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
            {` · 권장 1~${LEARN_RECOMMENDED}개, 최대 ${LEARN_MAX}개`}
          </Text>
        </Text>
        {files.length > 0 && (
          <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setChecked(files, false)}>선택 해제</Button>
        )}
        <Toolbar.Spacer />
        <Button
          variant="filled"
          color={color}
          className={classes.runButton}
          leftSection={<IconPlayerPlay size={16} fill="currentColor" />}
          rightSection={<Badge size="md" variant="white" color={color} circle={n < 10}>{n}</Badge>}
          loading={starting}
          disabled={!n || running || tooMany}
          title={running ? '실행 중인 작업이 끝나면 누를 수 있습니다' : tooMany ? `분석은 한 번에 ${LEARN_MAX}개까지` : !n ? '왼쪽 체크박스로 파일을 고르세요' : undefined}
          onClick={run}
        >
          분석 실행
        </Button>
      </Group>
    </>
  );
}

/** files 를 분석: 주의 사항을 모아 실행 팝업으로 넘긴다 (목록의 실행 버튼과 오른쪽 상세의 "이 파일 분석"이 같이 쓴다) */
export function startAnalysis(files: string[]) {
  if (!files.length) return void toast('분석할 파일을 고르세요');
  const status = useLearnStore.getState().status;
  const all = useScanStore.getState().result?.files ?? [];
  const kind = useConfigStore.getState().cfg.kind;
  const secondary = new Set(all.filter(f => isSecondary(f, kind, all)).map(f => f.rel));
  const warnings = runWarnings(files, status, files.filter(r => secondary.has(r)).length, kind, !!useProfileStore.getState().info?.exists);
  void useLearnStore.getState().start(files, warnings);
}
