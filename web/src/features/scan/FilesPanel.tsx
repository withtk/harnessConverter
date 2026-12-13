import { Fragment, useEffect, useMemo, useState } from 'react';
import { Alert, Anchor, Badge, Button, Group, Progress, SegmentedControl, Stack, Table, Text } from '@mantine/core';
import { useShallow } from 'zustand/react/shallow';
import { HelpTip, TextField } from '@/components';
import { useUiStore } from '@/app/uiStore';
import { toast } from '@/lib/notify';
import type { AsisKind, FileEntry, LearnStatus, NoteDigest, ScanResult } from '@/api/types';
import { IconChevronDown, IconChevronRight, IconFileSearch, IconPlayerPlay } from '@/components/icons';
import { useJobRunning, useJobStore } from '../job';
import { openDoc } from '../doc/docStore';
import { LEARN_RECOMMENDED, useLearnStore, useLearnSync } from '../learn/learnStore';
import { useProfileStore } from '../profile/profileStore';
import { useConfigStore } from '../config/configStore';
import { asisDoc, noteDoc } from './docRefs';
import { filterFiles, isSecondary, useScanStore } from './scanStore';
import classes from './scan.module.css';

type Filter = 'all' | 'todo' | 'analyzed';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'todo', label: '미분석' },
  { value: 'analyzed', label: '분석됨' },
];
/** 한 칸에 미리 보여 줄 항목 수 (나머지는 행을 펼치면 다 보인다) */
const PREVIEW = 2;

const baseName = (p: string) => p.slice(p.replace(/\\/g, '/').lastIndexOf('/') + 1);
const dirName = (p: string) => {
  const i = p.replace(/\\/g, '/').lastIndexOf('/');
  return i < 0 ? '' : p.slice(0, i + 1);
};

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
function runWarnings(files: string[], status: LearnStatus | null, secondary: number, profileExists: boolean): string[] {
  const w: string[] = [];
  if (files.length > LEARN_RECOMMENDED) w.push(`한 번에 ${LEARN_RECOMMENDED}개 이하를 권장합니다. 많으면 종합(프로필 개정안) 품질이 떨어지고 검토하기 어렵습니다.`);
  if (!profileExists) w.push('전체 구조 프로필이 없습니다. 위의 "전체 구조 분석"을 먼저 하면 더 정확합니다.');
  if (secondary) w.push(`include 조각 ${secondary}개가 들어 있습니다. 조각은 그것을 불러 쓰는 화면과 함께 읽으므로 보통 따로 돌릴 필요가 없습니다.`);
  if (status?.pending.length) w.push(`${status.pending.map(p => p.toUpperCase()).join(', ')}의 프로필 개정안이 승인 대기 중입니다. 승인 전이라 지금 프로필로 실행합니다.`);
  return w;
}

/** 전공정인데 컨트롤러를 하나도 못 찾았을 때: 전체 구조 분석(프로필 8. 진입점 파일)을 권한다 */
function NeedProfile({ result }: { result: ScanResult }) {
  const analyze = useProfileStore(s => s.analyze);
  const starting = useProfileStore(s => s.starting);
  const running = useJobRunning();
  return (
    <Stack align="center" gap="xs" maw={360} mx="auto" ta="center" py="xl">
      <Text size="sm">.java {result.javaFiles ?? 0}개에서 컨트롤러를 찾지 못했습니다.</Text>
      <Text size="xs" c="dimmed">
        라우트·매핑·EventBus 수신 등록문이 있거나 이름이 …Controller.java 인 소스를 컨트롤러로 봅니다. 전체 구조 분석을 하면 프로필 "8. 진입점 파일"에 진입점 소스를 뽑아 두고, 그 목록이 파일 목록이 됩니다.
      </Text>
      <Button size="xs" loading={starting} disabled={running} onClick={() => void analyze()}>
        {result.needProfile === 'missing' ? '전체 구조 분석' : '전체 구조 다시 분석'}
      </Button>
    </Stack>
  );
}

/** 지금 실행 중인 분석 작업이 다루는 파일 */
function useRunningFiles() {
  const key = useJobStore(s => {
    const j = s.job;
    if (!j || j.config.kind !== 'learn') return '';
    return j.tasks.filter(t => t.role !== 'merge' && (t.status === 'running' || t.status === 'queued')).map(t => t.file).join('\n');
  });
  return useMemo(() => new Set(key ? key.split('\n') : []), [key]);
}

/** 칸 하나: 앞 몇 개만, 나머지는 "+n" */
function Preview({ items, mono = true, title }: { items: string[]; mono?: boolean; title?: (s: string) => string }) {
  if (!items.length) return <Text size="xs" c="dimmed">없음</Text>;
  return (
    <Stack gap={0}>
      {items.slice(0, PREVIEW).map(s => (
        <Text key={s} size="xs" ff={mono ? 'monospace' : undefined} truncate="end" title={title ? title(s) : s}>{s}</Text>
      ))}
      {items.length > PREVIEW && <Text size="xs" c="dimmed">+{items.length - PREVIEW}</Text>}
    </Stack>
  );
}

/** 펼친 행: 노트 요지 전부 + 노트·원문 열기 + 다시 분석 */
function DigestDetail({ rel, round, digest, file, kind, running, onFocus }: {
  rel: string; round: string; digest?: NoteDigest; file: FileEntry; kind: AsisKind | ''; running: boolean; onFocus: (rel: string) => void;
}) {
  const List = ({ title, items }: { title: string; items: string[] }) => (
    <div>
      <Text size="xs" fw={700} c="dimmed" mb={2}>{title} ({items.length})</Text>
      {items.length ? items.map(p => <Text key={p} size="xs" ff="monospace" style={{ overflowWrap: 'anywhere' }}>{p}</Text>) : <Text size="xs" c="dimmed">없음</Text>}
    </div>
  );
  return (
    <Stack gap="sm" className={classes.detail}>
      {digest?.summary && <Text size="sm">{digest.summary}</Text>}
      <div className={classes.detailGrid}>
        <div>
          <Text size="xs" fw={700} c="dimmed" mb={2}>{kind === 'pre' ? '진입점 (API)' : '서버 호출 (API)'} ({digest?.apis.length ?? 0})</Text>
          {digest?.apis.length
            ? digest.apis.map((a, i) => (
              <Text key={i} size="xs" style={{ overflowWrap: 'anywhere' }}>
                <Text span ff="monospace" size="xs">{a.api}</Text>
                {a.trigger && <Text span c="dimmed" size="xs"> · {a.trigger}</Text>}
              </Text>
            ))
            : <Text size="xs" c="dimmed">없음</Text>}
        </div>
        <List title="비즈니스 로직 (호출 사슬)" items={digest?.logic ?? []} />
        <List title="데이터 (SQL·외부 연동)" items={digest?.data ?? []} />
      </div>
      {!!digest?.tobeApis && <Text size="xs" c="dimmed">TO-BE 설계안 API {digest.tobeApis}개 — 노트 전문에서 확인</Text>}
      {!!file.includedBy?.length && (
        <Text size="xs" c="dimmed">
          이 파일을 include 하는 화면:{' '}
          {file.includedBy.map(p => <Anchor key={p} component="button" size="xs" ff="monospace" mr={6} onClick={() => onFocus(p)}>{p}</Anchor>)}
        </Text>
      )}
      <Group gap="xs">
        <Button size="xs" variant="light" color="violet" leftSection={<IconFileSearch size={14} />} onClick={() => openDoc(noteDoc(rel, round))}>노트 전문 ({round.toUpperCase()})</Button>
        <Button size="xs" variant="default" onClick={() => openDoc(asisDoc(rel))}>AS-IS 원문</Button>
        <Button size="xs" variant="subtle" color="gray" disabled={running} onClick={() => startAnalysis([rel])}>다시 분석</Button>
      </Group>
    </Stack>
  );
}

/** 본문: 분석 대상 파일(후공정 화면 JSP · 전공정 컨트롤러) 전체를 한 표로 — 분석됐으면 결과 요지, 아니면 분석 버튼 */
export function FilesPanel() {
  useLearnSync();
  const result = useScanStore(s => s.result);
  const filter = useScanStore(s => s.filter);
  const setFilter = useScanStore(s => s.setFilter);
  const focus = useScanStore(s => s.focus);
  const setFocus = useScanStore(s => s.setFocus);
  const byPath = useScanStore(useShallow(filterFiles));
  const status = useLearnStore(s => s.status);
  const openProject = useUiStore(s => s.openProject);
  const kind = useConfigStore(s => s.cfg.kind);
  const jobRunning = useJobRunning();
  const runningFiles = useRunningFiles();
  const [show, setShow] = useState<Filter>('all');

  const all = result?.files ?? [];
  const targets = all.filter(f => !isSecondary(f, kind));
  const fragments = all.length - targets.length;
  const analyzedCount = targets.filter(f => status?.files[f.rel]).length;
  const pct = targets.length ? Math.round((analyzedCount / targets.length) * 100) : 0;
  // 펼친 조각(include 한 화면에서 링크로 온 것)은 목록에 없어도 보이게
  const rows = byPath.filter(f => {
    if (isSecondary(f, kind) && f.rel !== focus) return false;
    const done = !!status?.files[f.rel];
    return show === 'all' || (show === 'analyzed' ? done : !done);
  });
  // 폴더별 묶음 머리줄: 보이는 행 기준 분석 수
  const groups = new Map<string, { done: number; total: number }>();
  for (const f of rows) {
    const g = groups.get(dirName(f.rel)) ?? { done: 0, total: 0 };
    g.total++;
    if (status?.files[f.rel]) g.done++;
    groups.set(dirName(f.rel), g);
  }
  const unit = kind === 'pre' ? '컨트롤러' : '화면';
  const toggle = (rel: string) => setFocus(focus === rel ? null : rel);
  // 완료 목록·분석 기록에서 파일을 고르면 그 행이 보이게 스크롤
  useEffect(() => {
    if (!focus) return;
    document.querySelector(`tr[data-rel="${CSS.escape(focus)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [focus]);

  if (!result) {
    return (
      <Stack align="center" gap="xs" py="xl">
        <Text size="sm" c="dimmed">아직 연 프로젝트가 없습니다</Text>
        <Button size="xs" onClick={openProject}>프로젝트 열기</Button>
      </Stack>
    );
  }

  return (
    <div className={classes.panel}>
      <SkippedDirsNotice />
      <div className={classes.head}>
        <Group gap="xs" wrap="nowrap" className={classes.progress}>
          <Text size="sm" fw={700} style={{ whiteSpace: 'nowrap' }}>{unit} {analyzedCount} / {targets.length} 분석됨</Text>
          <Progress value={pct} color="violet" size="md" radius="xl" flex={1} miw={80} aria-label="분석 진행률" />
          <Text size="xs" c="dimmed">{pct}%</Text>
        </Group>
        <Group gap={4} wrap="nowrap">
          <SegmentedControl size="xs" value={show} onChange={v => setShow(v as Filter)} data={FILTERS} aria-label="목록 필터" />
          <HelpTip help="fileFilter" />
        </Group>
        <TextField mono w={220} placeholder="경로 필터 (예: board/)" value={filter} onChange={setFilter} />
      </div>

      {result.needProfile ? <NeedProfile result={result} /> : (
        <div className={classes.tableWrap}>
          <Table stickyHeader highlightOnHover verticalSpacing={6} className={classes.table}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th w={28} />
                <Table.Th>{kind === 'pre' ? '컨트롤러 (.java)' : '화면 (JSP)'}</Table.Th>
                <Table.Th w="22%">{kind === 'pre' ? '진입점 (API)' : '서버 호출 (API)'}</Table.Th>
                <Table.Th w="22%">비즈니스 로직</Table.Th>
                <Table.Th w="15%">데이터</Table.Th>
                <Table.Th w={84} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((f, i) => {
                const st = status?.files[f.rel];
                const dir = dirName(f.rel);
                const g = i === 0 || dirName(rows[i - 1].rel) !== dir ? groups.get(dir) : undefined;
                const d = st?.digest;
                const busy = runningFiles.has(f.rel);
                const open = focus === f.rel && !!st;
                return (
                  <Fragment key={f.rel}>
                    {g && (
                      <Table.Tr className={classes.groupRow}>
                        <Table.Td colSpan={6}>
                          <Text size="xs" ff="monospace" fw={600} span>{dir || './'}</Text>
                          <Text size="xs" c="dimmed" span ml={8}>{g.done} / {g.total} 분석됨</Text>
                        </Table.Td>
                      </Table.Tr>
                    )}
                    <Table.Tr data-rel={f.rel} className={st ? classes.rowDone : classes.rowTodo} data-open={open || undefined} onClick={st ? () => toggle(f.rel) : undefined}>
                      <Table.Td>{st ? (open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />) : null}</Table.Td>
                      <Table.Td title={f.rel}>
                        <Group gap={6} wrap="nowrap">
                          <span className={classes.dot} data-state={busy ? 'busy' : st ? 'done' : 'todo'} />
                          <Text size="sm" fw={600} ff="monospace" truncate="start" miw={0}>{baseName(f.rel)}</Text>
                          {f.entryBy?.includes('route') && (
                            <Badge size="xs" variant="light" color="teal" tt="none" style={{ flex: 'none' }} title={`라우트·매핑·EventBus 수신 등록문 ${f.entries}개`}>라우트 {f.entries}</Badge>
                          )}
                          {f.entryBy?.includes('profile') && (
                            <Badge size="xs" variant="light" color="blue" tt="none" style={{ flex: 'none' }} title={'프로필 "8. 진입점 파일"에 있는 소스'}>프로필</Badge>
                          )}
                        </Group>
                      </Table.Td>
                      {st ? (
                        <>
                          <Table.Td><Preview items={(d?.apis ?? []).map(a => a.api)} /></Table.Td>
                          <Table.Td><Preview items={(d?.logic ?? []).map(baseName)} title={s => d?.logic.find(p => baseName(p) === s) ?? s} /></Table.Td>
                          <Table.Td><Preview items={(d?.data ?? []).map(baseName)} title={s => d?.data.find(p => baseName(p) === s) ?? s} /></Table.Td>
                          <Table.Td ta="right">
                            {busy
                              ? <Badge size="sm" color="yellow" variant="light" tt="none">분석 중</Badge>
                              : <Badge size="sm" color="violet" variant="light" tt="none">{st.round.toUpperCase()}</Badge>}
                          </Table.Td>
                        </>
                      ) : (
                        <>
                          <Table.Td colSpan={3}><Text size="xs" c="dimmed">{busy ? '분석하는 중입니다' : '아직 분석하지 않았습니다'}</Text></Table.Td>
                          <Table.Td ta="right">
                            {busy
                              ? <Badge size="sm" color="yellow" variant="light" tt="none">분석 중</Badge>
                              : (
                                <Button size="compact-xs" color="violet" leftSection={<IconPlayerPlay size={11} fill="currentColor" />} disabled={jobRunning} title={jobRunning ? '실행 중인 작업이 끝나면 누를 수 있습니다' : undefined} onClick={() => startAnalysis([f.rel])}>
                                  분석
                                </Button>
                              )}
                          </Table.Td>
                        </>
                      )}
                    </Table.Tr>
                    {open && st && (
                      <Table.Tr className={classes.detailRow}>
                        <Table.Td />
                        <Table.Td colSpan={5}>
                          <DigestDetail rel={f.rel} round={st.round} digest={d} file={f} kind={kind} running={jobRunning} onFocus={setFocus} />
                        </Table.Td>
                      </Table.Tr>
                    )}
                  </Fragment>
                );
              })}
            </Table.Tbody>
          </Table>
          {!rows.length && (
            <Text size="sm" c="dimmed" ta="center" py="xl">
              {targets.length ? '이 필터에 맞는 파일이 없습니다' : '대상 파일이 없습니다'}
            </Text>
          )}
        </div>
      )}
      <Text size="xs" c="dimmed" mt={6}>
        {kind === 'pre'
          ? `컨트롤러 ${all.length}개 (.java ${result.javaFiles ?? all.length}개 중). 서비스·DAO는 컨트롤러를 분석할 때 함께 읽습니다.`
          : `화면 ${targets.length}개${fragments ? ` · include 조각 ${fragments}개는 그것을 쓰는 화면을 분석할 때 함께 읽습니다` : ''}.`}
        {' '}분석된 행을 누르면 API·비즈니스 로직·데이터 전체와 노트 전문을 볼 수 있습니다.
      </Text>
    </div>
  );
}

/** files 를 분석: 주의 사항을 모아 실행 팝업으로 넘긴다 (표의 "분석"·"다시 분석", 분석 기록의 추천 파일이 같이 쓴다) */
export function startAnalysis(files: string[]) {
  if (!files.length) return void toast('분석할 파일이 없습니다');
  const status = useLearnStore.getState().status;
  const all = useScanStore.getState().result?.files ?? [];
  const kind = useConfigStore.getState().cfg.kind;
  const secondary = new Set(all.filter(f => isSecondary(f, kind)).map(f => f.rel));
  const warnings = runWarnings(files, status, files.filter(r => secondary.has(r)).length, !!useProfileStore.getState().info?.exists);
  void useLearnStore.getState().start(files, warnings);
}
