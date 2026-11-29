import { useCallback, useMemo, useState } from 'react';

const EMPTY = new Set<string>();
/** 코드 작성 기록이 없는 파일 (memo 가 깨지지 않게 같은 객체) */
const NO_CODE = {};
import { Alert, Badge, Button, Group, List, Modal, SegmentedControl, Stack, Text } from '@mantine/core';
import { useShallow } from 'zustand/react/shallow';
import { CheckField, HelpTip, ListPanel, TextField, Toolbar } from '@/components';
import { useUiStore } from '@/app/uiStore';
import { formatCount } from '@/lib/format';
import { useJobRunning, useJobStore } from '../job';
import { LEARN_MAX, LEARN_RECOMMENDED, useLearnStore, useLearnSync } from '../learn/learnStore';
import { useProfileStore } from '../profile/profileStore';
import { filterFiles, isFragment, selectedFiles, useScanStore } from './scanStore';
import { FileRow } from './FileRow';
import { IconPlayerPlay } from '@/components/icons';
import classes from './scan.module.css';
import { FileTree } from './FileTree';
import { allDirPaths, buildTree } from './buildFileTree';
import { storage } from '@/lib/storage';
import { toast } from '@/lib/notify';
import type { FileEntry, LearnStatus } from '@/api/types';
import { codeStage, type CodeStage } from './codeStage';

type BadgeFilter = 'all' | 'unlearned' | 'learned' | 'migrated' | 'fragment' | CodeStage | 'done';

/** 학습 모드: 학습 상태 / 코드 작성 모드: 단계(BE 전 → 확인 대기 → FE 대기 → FE 완료) */
const LEARN_FILTERS = [{ value: 'all', label: '전체' }, { value: 'unlearned', label: '미학습' }, { value: 'learned', label: '학습됨' }, { value: 'migrated', label: '이관됨' }, { value: 'fragment', label: '조각' }];
const CODE_FILTERS = [{ value: 'all', label: '전체' }, { value: 'unlearned', label: '미학습' }, { value: 'none', label: 'BE 전' }, { value: 'be', label: '확인 대기' }, { value: 'confirmed', label: 'FE 대기' }, { value: 'done', label: 'FE 완료' }, { value: 'fragment', label: '조각' }];

const stageOf = (status: LearnStatus | null, rel: string) => codeStage(status?.code?.[rel]);
type ViewMode = 'tree' | 'list';

/** 스캔 결과 확장자별 개수 */
function ExtCounts() {
  const result = useScanStore(s => s.result);
  if (!result) return null;
  const top = Object.entries(result.counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return (
    <Group gap={6} mb="sm">
      {!!result.scanDirs?.length && (
        <Badge variant="light" tt="none" fw={500} title="스캔 대상 폴더 (AS-IS 기준). 왼쪽 1. 경로에서 바꿉니다">
          대상 폴더: {result.scanDirs.map(d => d + '/').join(', ')}
        </Badge>
      )}
      <Badge variant="default" tt="none" fw={400}>
        전체 {formatCount(result.total)}개{result.truncated ? ' (일부만)' : ''}
      </Badge>
      {top.map(([ext, n]) => (
        <Badge key={ext} variant="default" tt="none" fw={400}>{ext} {formatCount(n)}</Badge>
      ))}
    </Group>
  );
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

/** 실행 전 확인창: 코드 작성은 항상, 학습은 경고가 있을 때만. files 는 실제로 실행할 파일, skipped 는 선택했지만 이번 단계에서 빼는 파일 */
function RunConfirm({ files, skipped, fragments, opened, onClose, onRun }: { files: string[]; skipped: string[]; fragments: number; opened: boolean; onClose: () => void; onRun: () => void }) {
  const mode = useUiStore(s => s.mode);
  const phase = useUiStore(s => s.phase);
  const status = useLearnStore(s => s.status);
  const profile = useProfileStore(s => s.info);
  const pending = status?.pending ?? [];
  const unlearned = files.filter(f => !status?.files[f]);
  const learn = mode === 'learn', fe = !learn && phase === 'fe';
  const action = learn ? '학습 실행' : fe ? 'FE 실행' : 'BE 실행';
  const redo = !learn && !fe ? files.filter(f => stageOf(status, f) !== 'none').length : 0;
  const skippedBy = (st: CodeStage) => skipped.filter(f => stageOf(status, f) === st).length;
  return (
    <Modal opened={opened} onClose={onClose} title={`${action} — ${files.length}개`} size="lg">
      <Stack gap="sm">
        {learn ? (
          <>
            <Text size="sm">선택한 JSP마다 학습 노트를 쓰고, 마지막에 종합(프로필 개정안 + 라운드 요약)을 실행합니다. TO-BE에는 <code>.harness/</code> 아래 문서만 씁니다.</Text>
            {files.length > LEARN_RECOMMENDED && <Alert color="orange" p="xs">권장은 {LEARN_RECOMMENDED}개 이하입니다. 많으면 종합 품질이 떨어지고 사람이 검토하기 어렵습니다.</Alert>}
          </>
        ) : fe ? (
          <>
            <Text size="sm">BE 확인된 파일의 frontend를 씁니다. 각 파일의 BE 인계 문서(<code>.harness/handoff/</code>)가 <code>{'{{handoff}}'}</code>로 들어가고, backend는 읽기만 합니다.</Text>
            {skipped.length > 0 && (
              <Alert color="orange" p="xs">
                선택한 파일 중 {skipped.length}개는 BE 확인 전이라 뺍니다
                {` (BE 전 ${skippedBy('none') + skippedBy('legacy')}개 · 확인 대기 ${skippedBy('be')}개)`}. 확인 대기 파일은 인계 문서를 보고 "BE 확인"을 누르세요.
              </Alert>
            )}
          </>
        ) : (
          <>
            <Text size="sm">선택한 JSP마다 backend를 만들고 BE 인계 문서(API·타입·화면 동작)를 씁니다. frontend는 쓰지 않습니다 — 결과를 확인하고 "BE 확인"을 누른 뒤 FE를 실행하세요.</Text>
            <List size="sm" spacing={2}>
              <List.Item>학습 노트가 있는 파일: {files.length - unlearned.length}개 (그 노트가 <code>{'{{note}}'}</code>로 들어갑니다)</List.Item>
              <List.Item>미학습 파일: {unlearned.length}개 — 미학습 파일은 프로필만으로 이관합니다</List.Item>
              <List.Item>프로필: {profile?.exists ? (profile.validation?.ok ? '있음 · 검증 통과' : '있음 · ⚠ 검증 실패') : '없음 (AS-IS 분석 권장)'}</List.Item>
            </List>
            {redo > 0 && <Alert color="orange" p="xs">이미 BE를 실행한 파일 {redo}개가 있습니다. 다시 실행하면 BE 확인이 풀리고, 확인 후 FE도 다시 실행해야 할 수 있습니다.</Alert>}
          </>
        )}
        {fragments > 0 && (
          <Alert color="orange" p="xs">
            include 조각 {fragments}개가 선택돼 있습니다. 조각은 그것을 불러 쓰는 화면을 {learn ? '학습' : '이관'}할 때 함께 읽으므로 보통 따로 돌릴 필요가 없습니다.
          </Alert>
        )}
        {pending.length > 0 && (
          <Alert color="violet" p="xs">
            {pending.map(p => p.toUpperCase()).join(', ')}가 승인 대기 중 — 개정안이 아니라 현재 프로필로 {learn ? '학습' : '이관'}합니다.
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>취소</Button>
          <Button color={learn ? 'violet' : fe ? 'teal' : undefined} disabled={!files.length} onClick={() => { onClose(); onRun(); }}>{action}</Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export function FilesPanel() {
  useLearnSync();
  const { result, checked, filter, setFilter, setChecked } = useScanStore();
  const byPath = useScanStore(useShallow(filterFiles));
  const running = useJobRunning();
  const start = useJobStore(s => s.start);
  const mode = useUiStore(s => s.mode);
  const status = useLearnStore(s => s.status);
  const startLearn = useLearnStore(s => s.start);
  const starting = useLearnStore(s => s.starting);
  const confirmBe = useLearnStore(s => s.confirmBe);
  const phase = useUiStore(s => s.phase);
  const setPhase = useUiStore(s => s.setPhase);
  const [badge, setBadge] = useState<BadgeFilter>('all');
  const [confirm, setConfirm] = useState(false);
  const [view, setViewState] = useState<ViewMode>(() => (storage.get<string>('fileView', 'tree') === 'list' ? 'list' : 'tree'));
  const setView = (v: ViewMode) => { storage.set('fileView', v); setViewState(v); };
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const learn = mode === 'learn', fe = !learn && phase === 'fe';
  // 모드를 바꾸면 그 모드에 없는 필터는 전체로
  const filters = learn ? LEARN_FILTERS : CODE_FILTERS;
  const badgeNow: BadgeFilter = filters.some(o => o.value === badge) ? badge : 'all';

  const visible = byPath.filter(f => {
    if (badgeNow === 'all') return true;
    if (badgeNow === 'fragment') return isFragment(f);
    const l = !!status?.files[f.rel];
    if (badgeNow === 'learned') return l;
    if (badgeNow === 'unlearned') return !l;
    if (badgeNow === 'migrated') return !!status?.migrated[f.rel];
    const st = stageOf(status, f.rel);
    return badgeNow === 'done' ? st === 'fe' || st === 'legacy' : st === badgeNow;
  });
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
      learned={status?.files[f.rel]?.round}
      migrated={!!status?.migrated[f.rel]}
      code={learn ? undefined : status?.code?.[f.rel] ?? (status?.code ? NO_CODE : undefined)}
      label={label}
      depth={depth}
    />
  );
  const allOn = visible.length > 0 && visibleChecked === visible.length;
  const files = selectedFiles({ result, checked });
  const fragmentRels = useMemo(() => new Set(result?.files.filter(isFragment).map(f => f.rel)), [result]);
  const selectedFragments = files.filter(r => fragmentRels.has(r)).length;
  // FE는 BE 확인된 파일만 실행한다. 나머지 선택은 확인창에서 뺀다고 알린다
  const runFiles = fe ? files.filter(r => !!status?.code?.[r]?.confirmed) : files;
  const skipped = fe ? files.filter(r => !runFiles.includes(r)) : [];
  const toConfirm = learn ? [] : files.filter(r => stageOf(status, r) === 'be');
  const toUnconfirm = learn ? [] : files.filter(r => !!status?.code?.[r]?.confirmed);
  const n = runFiles.length;
  const tooMany = learn && n > LEARN_MAX;
  const run = () => (learn ? startLearn(files) : start(runFiles));
  const request = () => {
    if (learn && !status?.pending.length && n <= LEARN_RECOMMENDED && !selectedFragments) return void run(); // 학습은 경고가 있을 때만 확인창
    setConfirm(true);
  };

  return (
    <>
      <ExtCounts />
      <SkippedDirsNotice />
      <Toolbar>
        <CheckField
          label="전체"
          value={allOn}
          indeterminate={visibleChecked > 0 && !allOn}
          onChange={on => setChecked(visible.map(f => f.rel), on)}
        />
        <TextField mono w={240} placeholder="경로 필터 (예: board/)" value={filter} onChange={setFilter} />
        <Group gap={4} wrap="nowrap">
          <SegmentedControl
            size="xs"
            value={badgeNow}
            onChange={v => setBadge(v as BadgeFilter)}
            data={filters}
            aria-label={learn ? '학습 상태 필터' : '코드 작성 단계 필터'}
          />
          <HelpTip help="fileFilter" />
        </Group>
        <Text size="xs" c={tooMany ? 'red' : 'dimmed'}>
          {files.length} / {result?.files.length ?? 0}개 선택{learn ? ` · 권장 1~${LEARN_RECOMMENDED}개, 최대 ${LEARN_MAX}개` : fe && skipped.length ? ` · FE 실행 ${n}개 (확인 전 ${skipped.length}개 제외)` : ''}
        </Text>
        <Toolbar.Spacer />
        {!learn && (
          <Group gap={4} wrap="nowrap" ml="auto">
            <Button
              size="xs" variant="light" color="teal"
              disabled={!toConfirm.length}
              title={toConfirm.length ? '인계 문서와 backend를 확인했으면 누르세요. 확인된 파일만 FE를 실행할 수 있습니다' : '선택한 파일 중 "BE 완료 · 확인 대기"인 파일이 없습니다'}
              onClick={() => void confirmBe(toConfirm, true)}
            >
              BE 확인 ({toConfirm.length})
            </Button>
            {toUnconfirm.length > 0 && (
              <Button size="xs" variant="subtle" color="gray" onClick={() => void confirmBe(toUnconfirm, false)}>
                확인 취소 ({toUnconfirm.length})
              </Button>
            )}
            <HelpTip help="beConfirm" />
          </Group>
        )}
        {!learn && (
          <Group gap={4} wrap="nowrap">
            <SegmentedControl
              size="sm"
              value={phase}
              onChange={v => setPhase(v === 'fe' ? 'fe' : 'be')}
              data={[{ value: 'be', label: '1. BE' }, { value: 'fe', label: '2. FE' }]}
              aria-label="코드 작성 단계"
            />
            <HelpTip help="phase" />
          </Group>
        )}
        <Button
          size="md"
          variant="gradient"
          gradient={learn ? { from: 'violet.6', to: 'grape.6', deg: 120 } : fe ? { from: 'teal.6', to: 'cyan.7', deg: 120 } : { from: 'blue.6', to: 'indigo.7', deg: 120 }}
          className={classes.runButton}
          ml={learn ? 'auto' : undefined} // 줄이 넘쳐 아래로 내려가도 오른쪽 끝에
          leftSection={<IconPlayerPlay size={16} fill="currentColor" />}
          rightSection={<Badge size="md" variant="white" color={learn ? 'violet' : fe ? 'teal' : 'blue'} circle={n < 10}>{n}</Badge>}
          loading={starting}
          disabled={!n || running || tooMany}
          title={running ? '실행 중인 작업이 끝나면 누를 수 있습니다' : tooMany ? `학습은 한 번에 ${LEARN_MAX}개까지` : fe && !n && files.length ? '선택한 파일 중 BE 확인된 파일이 없습니다' : undefined}
          onClick={request}
        >
          {learn ? '학습 실행' : fe ? 'FE 실행' : 'BE 실행'}
        </Button>
      </Toolbar>
      {result && visible.length > 0 && (
        <Group gap="xs" mb={6} justify="space-between">
          <SegmentedControl
            size="xs"
            value={view}
            onChange={v => setView(v as ViewMode)}
            data={[{ value: 'tree', label: '폴더별' }, { value: 'list', label: '목록' }]}
            aria-label="보기 방식"
          />
          <Group gap={4} mr="auto">
            <Button
              size="compact-xs"
              variant="light"
              title="보이는 파일을 모두 선택합니다 (include 조각은 빼고. 조각 필터에서는 조각을 선택)"
              onClick={() => {
                const onlyFragments = badge === 'fragment';
                const pick = onlyFragments ? visible : visible.filter(f => !isFragment(f));
                setChecked(visible.map(f => f.rel), false);
                setChecked(pick.map(f => f.rel), true);
                const skipped = visible.length - pick.length;
                toast(onlyFragments ? `include 조각 ${pick.length}개를 선택했습니다` : `${pick.length}개를 선택했습니다${skipped ? ` — include 조각 ${skipped}개는 뺐습니다. 조각은 그것을 쓰는 화면을 이관할 때 함께 읽힙니다` : ''}`);
              }}
            >
              전체 선택
            </Button>
            <Button size="compact-xs" variant="subtle" color="gray" disabled={!visibleChecked} onClick={() => setChecked(visible.map(f => f.rel), false)}>
              선택 해제
            </Button>
          </Group>
          {view === 'tree' && (
            <Group gap={4}>
              <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setCollapsed(new Set())}>모두 펼치기</Button>
              <Button size="compact-xs" variant="subtle" color="gray" disabled={!!filter.trim()} onClick={() => setCollapsed(new Set(allDirPaths(tree)))}>모두 접기</Button>
            </Group>
          )}
        </Group>
      )}
      <ListPanel
        empty={
          !result ? 'AS-IS 경로를 입력하고 스캔하세요'
          : !visible.length && (result.files.length ? '필터에 맞는 파일이 없습니다' : '대상 파일이 없습니다')
        }
      >
        {view === 'tree' ? (
          <FileTree
            node={tree}
            checked={checked}
            collapsed={effectiveCollapsed}
            onToggleDir={toggleDir}
            onCheck={setChecked}
            renderFile={renderFile}
          />
        ) : (
          visible.map(f => renderFile(f))
        )}
      </ListPanel>
      <RunConfirm files={runFiles} skipped={skipped} fragments={selectedFragments} opened={confirm} onClose={() => setConfirm(false)} onRun={() => void run()} />
    </>
  );
}
