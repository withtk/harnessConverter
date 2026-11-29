import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Group, Stack, Tabs, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import type { RoundDetail } from '@/api/types';
import { DiffView, ListPanel, ListRow, SplitPane, StatusBadge, TextAreaField } from '@/components';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';
import { DocView } from '../doc/DocView';
import { useDocStore } from '../doc/docStore';
import { PROFILE_RULE, ValidationView } from '../profile/ProfileModal';
import { useScanStore } from '../scan/scanStore';
import { ROUND_COLOR, ROUND_LABEL, useLearnStore } from './learnStore';

/** "다음 라운드 추천" JSP — 누르면 대상 파일에서 선택 */
function Recommend({ paths }: { paths: string[] }) {
  const setChecked = useScanStore(s => s.setChecked);
  const result = useScanStore(s => s.result);
  const checked = useScanStore(s => s.checked);
  if (!paths.length) return null;
  const pick = (p: string) => {
    if (!result?.files.some(f => f.rel === p)) return void toast(`스캔 목록에 없습니다: ${p} — AS-IS 스캔을 먼저 하세요`);
    setChecked([p], true);
    toast(`대상 파일에서 선택: ${p}`);
  };
  return (
    <Group gap={6} mb="xs">
      <Text size="xs" c="dimmed">다음 라운드 추천 (누르면 대상 파일에서 선택):</Text>
      {paths.map(p => (
        <Badge key={p} variant={checked.has(p) ? 'filled' : 'light'} color="violet" tt="none" fw={500} style={{ cursor: 'pointer' }} onClick={() => pick(p)}>
          {checked.has(p) ? '✔ ' : ''}{p}
        </Badge>
      ))}
    </Group>
  );
}

function NotesTab({ d }: { d: RoundDetail }) {
  const notes = d.docs.notes;
  const [sel, setSel] = useState(notes.find(n => n.ok)?.rel ?? notes[0]?.rel ?? '');
  const push = useDocStore(s => s.push);
  const cur = notes.find(n => n.rel === sel);
  return (
    <SplitPane
      left={
        <ListPanel mah="54vh" empty={!notes.length && '노트가 없습니다'}>
          {notes.map(n => (
            <ListRow key={n.rel} title={n.file} selected={n.rel === sel} onClick={() => setSel(n.rel)}
              leading={<StatusBadge status={n.ok ? 'done' : n.ok === null ? 'queued' : 'failed'} label={n.ok ? '통과' : n.ok === null ? '대기' : '실패'} />}>
              {n.file}
            </ListRow>
          ))}
        </ListPanel>
      }
      right={
        cur ? (
          <DocView
            bare
            key={cur.rel}
            docRef={{ root: 'tobe', path: cur.rel }}
            height="46vh"
            emptyText="(노트 파일이 없습니다 — 태스크 로그를 확인하세요)"
            footer={cur.ok && (
              <Button variant="default" onClick={() => push({ type: 'doc', ref: { root: 'tobe', path: `.harness/learn/notes/${cur.file}.md`, title: `최신 노트: ${cur.file}` } })}>
                최신 노트 열기·편집
              </Button>
            )}
          />
        ) : <Text size="sm" c="dimmed">노트를 고르세요</Text>
      }
    />
  );
}

function ChangeTab({ d }: { d: RoundDetail }) {
  if (d.proposedText == null) return <Text size="sm" c="dimmed">개정안이 없습니다 (종합이 실패했거나 아직 실행 중).</Text>;
  // 승인 대기: 지금 프로필 ↔ 개정안. 끝난 라운드는 지금 프로필이 이미 바뀌었을 수 있어 라운드 시작 때 사본과 비교
  const pending = d.round.status === 'pending';
  const before = pending ? d.currentProfile ?? '' : d.baseText ?? '';
  return (
    <Stack gap={4}>
      <Text size="xs" c="dimmed">
        {pending ? `지금 프로필(${d.profileRel}) ↔ 개정안` : '라운드 시작 때 프로필 ↔ 개정안'}
        {before ? '' : ' — 비교할 프로필이 없어 전부 추가로 보입니다'}
      </Text>
      {pending && d.profileChanged && <Alert color="orange" p="xs">이 라운드를 시작한 뒤 프로필이 바뀌었습니다. 승인하면 그 변경은 이력으로만 남습니다.</Alert>}
      <DiffView before={before} after={d.proposedText} height="50vh" />
    </Stack>
  );
}

function CheckTab({ d }: { d: RoundDetail }) {
  return (
    <Stack gap="md" style={{ height: '56vh', overflow: 'auto' }}>
      <ValidationView v={d.validation.proposed} what="프로필 개정안" rule={PROFILE_RULE} />
      <ValidationView v={d.validation.summary} what="라운드 요약" rule="섹션 1~6 제목, 20,000자 이하" />
      {d.round.merge?.outside && <Text size="sm" c="red">✗ 종합 태스크가 TO-BE의 .harness/ 밖 파일을 바꿔 실패 처리했습니다</Text>}
      {d.docs.notes.map(n => (
        <ValidationView key={n.file} v={n.validation} what={`노트 ${n.file}`} rule={n.ok === false && !n.validation ? '하네스가 실패해 검사하지 않았습니다' : '섹션 1~8 제목, 15,000자 이하(8,000자 권장), AS-IS 실제 경로 2개 이상, .harness/ 밖 변경 없음'} />
      ))}
    </Stack>
  );
}

/** 학습 라운드 팝업 (문서 팝업 안): 요약 | 노트 | 프로필 변경 | 검증 + 승인·고쳐서 승인·버리기 */
export function RoundPage({ id }: { id: string }) {
  const tobe = useConfigStore(s => s.cfg.tobe);
  const asis = useConfigStore(s => s.cfg.asis);
  const version = useLearnStore(s => s.version);
  const { approve, discard, remerge } = useLearnStore.getState();
  const close = useDocStore(s => s.close);
  const push = useDocStore(s => s.push);
  const [d, setD] = useState<RoundDetail | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<string | null>('summary');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setD(await harnessApi.round(tobe, asis, id)); setError(''); } catch (e) { setError((e as Error).message); }
  }, [tobe, asis, id]);
  useEffect(() => { void load(); }, [load, version]);

  if (!d) return <Text size="sm" c="dimmed">{error || '불러오는 중…'}</Text>;
  const r = d.round;
  const pending = r.status === 'pending';
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch (e) { toastError(e); } setBusy(false); };

  return (
    <Stack gap="xs">
      <Group gap="xs">
        <Badge color={ROUND_COLOR[r.status]} variant="light" tt="none">{ROUND_LABEL[r.status]}</Badge>
        <Text size="xs" c="dimmed">
          파일 {r.files.length}개 · 노트 통과 {r.notes.filter(n => n.ok).length}개 · 시작 {new Date(r.createdAt).toLocaleString('ko-KR')}
          {r.interrupted ? ' · 서버가 실행 중에 꺼져 중단됨' : ''}{r.edited ? ' · 고쳐서 승인' : ''}
        </Text>
      </Group>
      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List mb="xs">
          <Tabs.Tab value="summary">요약</Tabs.Tab>
          <Tabs.Tab value="notes">노트 ({d.docs.notes.length})</Tabs.Tab>
          <Tabs.Tab value="change">프로필 변경</Tabs.Tab>
          <Tabs.Tab value="check">검증</Tabs.Tab>
          {tab === 'edit' && <Tabs.Tab value="edit">개정안 고치기</Tabs.Tab>}
        </Tabs.List>
        <Tabs.Panel value="summary">
          <Recommend paths={d.recommend} />
          {d.docs.summary
            ? <DocView bare docRef={{ root: 'tobe', path: d.docs.summary }} height="48vh" />
            : <Text size="sm" c="dimmed">라운드 요약이 없습니다 ({ROUND_LABEL[r.status]}).</Text>}
        </Tabs.Panel>
        <Tabs.Panel value="notes"><NotesTab d={d} /></Tabs.Panel>
        <Tabs.Panel value="change"><ChangeTab d={d} /></Tabs.Panel>
        <Tabs.Panel value="check"><CheckTab d={d} /></Tabs.Panel>
        <Tabs.Panel value="edit">
          <TextAreaField value={draft} onChange={setDraft} autosize={false} styles={{ input: { height: '52vh' } }} aria-label="개정안 편집" />
        </Tabs.Panel>
      </Tabs>
      <Group justify="flex-end" gap="xs">
        {r.status === 'approved' && r.historyPath && (
          <Button variant="default" onClick={() => push({ type: 'doc', ref: { root: 'profile', path: r.historyPath!, title: `이전 프로필 (${r.historyPath})` } })}>이전 프로필(이력) 보기</Button>
        )}
        {(r.status === 'merge-failed' || pending) && (
          <Button variant="default" loading={busy} onClick={() => run(async () => { if (await remerge(id)) close(); })}>종합만 다시 실행</Button>
        )}
        {(pending || r.status === 'merge-failed' || r.status === 'failed') && tab !== 'edit' && (
          <Button variant="default" color="red" loading={busy} onClick={() => run(() => discard(id))}>버리기</Button>
        )}
        {pending && tab !== 'edit' && (
          <>
            <Button variant="default" disabled={d.proposedText == null} onClick={() => { setDraft(d.proposedText ?? ''); setTab('edit'); }}>고쳐서 승인</Button>
            <Button color="violet" loading={busy} disabled={!d.validation.proposed?.ok} onClick={() => run(() => approve(id))}>승인</Button>
          </>
        )}
        {pending && tab === 'edit' && (
          <>
            <Button variant="default" onClick={() => setTab('change')}>취소</Button>
            <Button color="violet" loading={busy} disabled={!draft.trim()} onClick={() => run(async () => { if (await approve(id, draft)) setTab('change'); })}>검증 후 승인</Button>
          </>
        )}
      </Group>
    </Stack>
  );
}
