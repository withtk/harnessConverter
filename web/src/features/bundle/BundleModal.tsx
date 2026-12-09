import { useCallback, useEffect, useMemo, useState } from 'react';
import { Accordion, Alert, Badge, Button, Checkbox, Code, Group, Loader, Modal, ScrollArea, Select, Stack, Text, TextInput } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import type { BundleApi, BundleDetail, BundleFile, BundleFileState, BundleInsertResult, BundleSummary } from '@/api/types';
import { DiffView } from '@/components';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';
import { openDoc, useDocStore } from '../doc/docStore';
import { useJobRunning } from '../job';
import { useLearnStore } from '../learn/learnStore';
import { useBundleStore } from './bundleStore';

const METHOD_COLOR: Record<string, string> = { GET: 'blue', POST: 'teal', PUT: 'orange', PATCH: 'yellow', DELETE: 'red' };
const STATUS: Record<string, { label: string; color: string }> = {
  ready: { label: '삽입 대기', color: 'orange' },
  inserted: { label: 'TO-BE에 삽입됨', color: 'teal' },
  replaced: { label: '다음 묶음으로 대체됨', color: 'gray' },
  failed: { label: '검사 실패', color: 'red' },
  stopped: { label: '중지됨', color: 'gray' },
  running: { label: '만드는 중', color: 'blue' },
};
const FILE_STATE: Record<BundleFileState, { label: string; color: string; title: string }> = {
  ok: { label: '넣을 수 있음', color: 'green', title: '그대로 TO-BE에 넣으면 됩니다' },
  same: { label: '이미 같음', color: 'gray', title: 'TO-BE에 이미 같은 내용이 있습니다' },
  exists: { label: '충돌: 이미 있음', color: 'red', title: '새 파일인데 TO-BE에 다른 내용의 같은 경로 파일이 있습니다' },
  changed: { label: '충돌: 원본 바뀜', color: 'red', title: '묶음을 만든 뒤 TO-BE의 이 파일이 바뀌었습니다 — 덮어쓰면 그 변경이 사라집니다' },
  missing: { label: '충돌: 원본 없음', color: 'red', title: '고칠 TO-BE 원본이 없어졌습니다' },
};
const fmt = (ms?: number) => (ms ? new Date(ms).toLocaleString() : '');
const shortRel = (rel: string) => rel.replace(/^.*\/(src\/main\/(java|resources)\/)/, '…/$1');

function ApiItem({ api, value, onChange, locked }: { api: BundleApi; value: string; onChange: (v: string) => void; locked: boolean }) {
  return (
    <Accordion.Item value={`api-${api.index}`}>
      <Accordion.Control>
        <Group gap="xs" wrap="nowrap">
          <Badge size="sm" w={64} color={METHOD_COLOR[api.method?.toUpperCase()] ?? 'gray'}>{api.method}</Badge>
          <Text ff="monospace" size="sm" fw={600} style={{ overflowWrap: 'anywhere' }}>{api.path}</Text>
          {api.summary && <Text size="sm" c="dimmed" truncate>{api.summary}</Text>}
          <Badge size="sm" variant={value ? 'light' : 'outline'} color={value ? 'violet' : 'gray'} tt="none" ml="auto" style={{ flex: 'none' }}>
            {value ? `API ID ${value}` : 'API ID 없음'}
          </Badge>
        </Group>
      </Accordion.Control>
      <Accordion.Panel>
        <Stack gap="sm">
          <TextInput
            label="API ID"
            description="Controller 메서드의 Swagger @Operation(operationId = …) 에 들어갑니다. 비우면 operationId 를 뺍니다"
            placeholder="예: SAL-001"
            value={value}
            disabled={locked}
            onChange={e => onChange(e.currentTarget.value)}
            w={360}
          />
          <Group gap="xl" align="flex-start">
            <Stack gap={2}>
              <Text size="xs" c="dimmed">Controller</Text>
              <Text size="sm" ff="monospace">{shortRel(api.controller)} · {api.handler}()</Text>
            </Stack>
            {api.request && <Stack gap={2}><Text size="xs" c="dimmed">요청</Text><Text size="sm" ff="monospace">{api.request}</Text></Stack>}
            {api.response && <Stack gap={2}><Text size="xs" c="dimmed">응답</Text><Text size="sm" ff="monospace">{api.response}</Text></Stack>}
            {api.asisUrl && <Stack gap={2}><Text size="xs" c="dimmed">AS-IS URL</Text><Text size="sm" ff="monospace">{api.asisUrl}</Text></Stack>}
            {api.sql && <Stack gap={2}><Text size="xs" c="dimmed">SQL ID / RFC</Text><Text size="sm" ff="monospace">{api.sql}</Text></Stack>}
          </Group>
          {!!api.files?.length && (
            <div>
              <Text size="xs" c="dimmed">쓰는 파일</Text>
              {api.files.map(f => <Text key={f} size="xs" ff="monospace">{f}</Text>)}
            </div>
          )}
          {api.code
            ? <Code block style={{ maxHeight: '40vh', overflow: 'auto' }}>{api.code}</Code>
            : <Text size="xs" c="orange">Controller에서 메서드 {api.handler} 를 찾지 못했습니다 — API ID를 넣을 수 없습니다</Text>}
        </Stack>
      </Accordion.Panel>
    </Accordion.Item>
  );
}

function FileItem({ f }: { f: BundleFile }) {
  const st = FILE_STATE[f.state];
  return (
    <Accordion.Item value={f.rel}>
      <Accordion.Control>
        <Group gap="xs" wrap="nowrap">
          <Badge size="sm" w={64} variant="light" color={f.kind === 'add' ? 'blue' : 'grape'}>{f.kind === 'add' ? '새 파일' : '수정'}</Badge>
          <Text ff="monospace" size="sm" style={{ overflowWrap: 'anywhere' }}>{f.rel}</Text>
          <Badge size="sm" variant="light" color={st.color} tt="none" title={st.title} ml="auto" style={{ flex: 'none' }}>{st.label}</Badge>
        </Group>
      </Accordion.Control>
      <Accordion.Panel>
        {f.current != null
          ? <DiffView before={f.current} after={f.content} height="45vh" />
          : <Code block style={{ maxHeight: '45vh', overflow: 'auto' }}>{f.content}</Code>}
      </Accordion.Panel>
    </Accordion.Item>
  );
}

/** BE 묶음 확인: API마다 코드를 보고 API ID를 넣은 뒤 TO-BE에 삽입한다 */
export function BundleModal() {
  const file = useBundleStore(s => s.file);
  const close = useBundleStore(s => s.close);
  const asis = useConfigStore(s => s.cfg.asis);
  const cfgTobe = useConfigStore(s => s.cfg.tobe);
  const cfgVerify = useConfigStore(s => s.cfg.verify);
  const reloadStatus = useLearnStore(s => s.load);
  const running = useJobRunning();
  // 인계 문서 팝업을 위에 띄웠으면 Esc 는 그것만 닫는다
  const docOpen = useDocStore(s => s.stack.length > 0);

  const [list, setList] = useState<BundleSummary[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [d, setD] = useState<BundleDetail | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [tobe, setTobe] = useState('');
  const [verify, setVerify] = useState('');
  const [force, setForce] = useState(false);
  const [busy, setBusy] = useState<'' | 'load' | 'save' | 'insert' | 'undo'>('');
  const [result, setResult] = useState<BundleInsertResult | null>(null);

  // 열 때: 묶음 목록, 가장 최근 것
  useEffect(() => {
    if (!file) return;
    setList([]); setId(null); setD(null); setResult(null); setForce(false);
    setTobe(cfgTobe); setVerify(cfgVerify);
    harnessApi.bundles(asis, file).then(l => { setList(l); setId(l[0]?.id ?? null); }).catch(toastError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const load = useCallback(async (bid: string, target: string) => {
    if (!file) return;
    setBusy('load');
    try {
      const x = await harnessApi.bundle(asis, file, bid, target);
      setD(x);
      setIds(x.apis.map(a => a.apiId || ''));
    } catch (e) { setD(null); toastError(e); }
    finally { setBusy(''); }
  }, [asis, file]);

  useEffect(() => { if (id) void load(id, tobe); /* TO-BE 경로는 "다시 비교"로 */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, load]);

  const dirty = useMemo(() => !!d && d.apis.some((a, i) => (a.apiId || '') !== (ids[i] ?? '').trim()), [d, ids]);
  const locked = d?.status !== 'ready';
  const inserted = d?.status === 'inserted';

  const saveIds = async () => {
    if (!file || !d) return false;
    setBusy('save');
    try {
      const r = await harnessApi.saveApiIds(asis, file, d.id, ids.map(v => v.trim()));
      const miss = r.results.filter(x => x.how === 'not-found' || x.how === 'no-controller').length;
      setD(await harnessApi.bundle(asis, file, d.id, tobe));
      toast(`API ID 저장 — Controller에 반영${miss ? ` (메서드를 못 찾은 API ${miss}개)` : ''}`);
      return true;
    } catch (e) { toastError(e); return false; }
    finally { setBusy(''); }
  };

  const insert = async () => {
    if (!file || !d) return;
    if (dirty && !(await saveIds())) return;
    setBusy('insert'); setResult(null);
    try {
      const r = await harnessApi.insertBundle({ asis, file, id: d.id, tobe, force, verify });
      setResult(r);
      if (r.ok) {
        toast(`TO-BE에 삽입 — 파일 ${r.inserted}개 (새 ${r.added} · 덮어씀 ${r.replaced})`);
        void reloadStatus();
        setList(await harnessApi.bundles(asis, file));
      }
      await load(d.id, tobe);
    } catch (e) { toastError(e); }
    finally { setBusy(''); }
  };

  const undo = async () => {
    if (!file || !d) return;
    setBusy('undo');
    try {
      const r = await harnessApi.undoBundle(asis, file, d.id);
      toast(`되돌림 — 복원 ${r.restored} · 삭제 ${r.removed}${r.skipped.length ? ` · 삽입 뒤 고친 파일 ${r.skipped.length}개는 그대로 둠` : ''}`);
      setResult(null);
      void reloadStatus();
      setList(await harnessApi.bundles(asis, file));
      await load(d.id, tobe);
    } catch (e) { toastError(e); }
    finally { setBusy(''); }
  };

  const st = d ? STATUS[d.status] ?? { label: d.status, color: 'gray' } : null;

  return (
    <Modal opened={!!file} onClose={close} closeOnEscape={!docOpen} size="90%" title={<Text fw={700}>BE 묶음 확인 · <Text span ff="monospace" inherit>{file}</Text></Text>}>
      {list.length === 0 ? (
        <Text size="sm" c="dimmed" py="xl" ta="center">{busy ? '불러오는 중…' : '아직 BE 묶음이 없습니다 — BE를 실행하세요'}</Text>
      ) : (
        <Stack gap="md">
          <Group gap="sm">
            <Select
              size="xs" w={260} allowDeselect={false} value={id} onChange={setId}
              data={list.map(b => ({ value: b.id, label: `${b.id.toUpperCase()} · ${fmt(b.createdAt)}${b.status === 'inserted' ? ' · 삽입됨' : ''}` }))}
            />
            {st && <Badge variant="light" color={st.color} tt="none">{st.label}</Badge>}
            {d && <Text size="xs" c="dimmed">API {d.apis.length}개 · 파일 {d.files.length}개 (새 파일 {d.files.filter(f => f.kind === 'add').length} · TO-BE 수정 {d.files.filter(f => f.kind === 'modify').length})</Text>}
            {busy === 'load' && <Loader size="xs" />}
            {d?.handoffRel && (
              <Button size="xs" variant="default" ml="auto" onClick={() => openDoc({ root: 'analysis', path: d.handoffRel!, title: `BE 인계 (${d.id.toUpperCase()}): ${file}` })}>인계 문서</Button>
            )}
          </Group>

          {d && (
            <ScrollArea.Autosize mah="max(240px, calc(100dvh - 420px))" type="auto" offsetScrollbars>
              <Stack gap="md">
                <div>
                  <Group justify="space-between" mb={4}>
                    <Text fw={700} size="sm">API {d.apis.length}개</Text>
                    {!locked && (
                      <Button size="xs" variant="light" disabled={!dirty} loading={busy === 'save'} onClick={() => void saveIds()}>API ID 저장</Button>
                    )}
                  </Group>
                  {d.apis.length === 0
                    ? <Text size="sm" c="dimmed">API 목록(apis.json)이 없습니다</Text>
                    : (
                      <Accordion multiple variant="separated" defaultValue={d.apis.length === 1 ? ['api-0'] : []}>
                        {d.apis.map((a, i) => (
                          <ApiItem key={a.index} api={a} value={ids[i] ?? ''} locked={locked} onChange={v => setIds(x => x.map((y, j) => (j === i ? v : y)))} />
                        ))}
                      </Accordion>
                    )}
                </div>
                <div>
                  <Text fw={700} size="sm" mb={4}>파일 {d.files.length}개</Text>
                  <Accordion multiple variant="contained">
                    {d.files.map(f => <FileItem key={f.rel} f={f} />)}
                  </Accordion>
                </div>
              </Stack>
            </ScrollArea.Autosize>
          )}

          {d && (
            <Stack gap="xs">
              {inserted && d.inserted && (
                <Alert color="teal" variant="light" p="xs">
                  <Text size="sm">{fmt(d.inserted.at)}에 <Text span ff="monospace" inherit>{d.inserted.tobe}</Text> 에 삽입했습니다. FE를 실행할 수 있습니다.</Text>
                </Alert>
              )}
              {!inserted && (
                <Group align="flex-end" gap="sm">
                  <TextInput size="xs" label="삽입할 TO-BE 폴더" value={tobe} onChange={e => setTobe(e.currentTarget.value)} w={380} disabled={locked} />
                  <Button size="xs" variant="default" disabled={!tobe || locked} onClick={() => void load(d.id, tobe)}>다시 비교</Button>
                  <TextInput size="xs" label="삽입 뒤 검증 명령 (TO-BE에서, 비우면 안 함)" value={verify} onChange={e => setVerify(e.currentTarget.value)} w={320} disabled={locked} placeholder="예: cd backend && ./gradlew compileJava" />
                </Group>
              )}
              {!inserted && d.conflicts.length > 0 && (
                <Alert color="red" variant="light" p="xs" title={`충돌 ${d.conflicts.length}개`}>
                  {d.conflicts.map(c => <Text key={c.rel} size="xs" ff="monospace">{FILE_STATE[c.state].label} — {c.rel}</Text>)}
                  <Checkbox mt={6} size="xs" label="덮어쓰고 삽입 (원본은 묶음의 backup/ 에 보관, 되돌리기로 복원)" checked={force} onChange={e => setForce(e.currentTarget.checked)} />
                </Alert>
              )}
              {result?.verify && (
                <Alert color={result.verify.code === 0 ? 'teal' : 'red'} variant="light" p="xs" title={`검증 ${result.verify.code === 0 ? '통과' : `실패 (exit ${result.verify.code})`} · ${result.verify.cmd}`}>
                  <Code block style={{ maxHeight: '20vh', overflow: 'auto' }}>{result.verify.tail || '(출력 없음)'}</Code>
                </Alert>
              )}
              <Group justify="flex-end" gap="sm">
                {d.status === 'ready' && dirty && <Text size="xs" c="orange">저장 안 한 API ID가 있습니다 — 삽입할 때 함께 저장합니다</Text>}
                {inserted && <Button variant="default" color="red" loading={busy === 'undo'} disabled={running} onClick={() => void undo()}>삽입 되돌리기</Button>}
                {d.status === 'ready' && (
                  <Button loading={busy === 'insert'} disabled={!tobe || running || (d.conflicts.length > 0 && !force)} onClick={() => void insert()}>
                    TO-BE에 삽입
                  </Button>
                )}
                <Button variant="default" onClick={close}>닫기</Button>
              </Group>
            </Stack>
          )}
        </Stack>
      )}
    </Modal>
  );
}
