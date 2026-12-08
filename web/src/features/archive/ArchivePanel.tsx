import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Accordion, Alert, Anchor, Badge, Box, Button, Code, Group, Loader, Stack, Table, Tabs, Text, TextInput, Textarea } from '@mantine/core';
import { IconRefresh } from '@/components/icons';
import type { ArchiveApi, ArchiveDesc, ArchiveJs, ArchiveRfc, ArchiveRfcCall, ArchiveSql, ArchiveTobe, ParamSource, SrcLoc } from '@/api/types';
import { CheckField, Toolbar } from '@/components';
import { toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';
import { showDoc } from '../doc/docStore';
import { useArchiveStore, type ArchiveTab } from './archiveStore';

const PAGE = 120;
const fmt = (ts: number) => new Date(ts).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
const short = (cls: string) => cls.split('.').pop() ?? cls;

/* ---------- 작은 조각 ---------- */

/** 파일:줄 — 누르면 AS-IS 파일을 문서 팝업으로 */
function Loc({ file, line, label }: SrcLoc & { label?: string }) {
  return (
    <Anchor component="button" type="button" size="xs" ff="monospace" ta="left" style={{ wordBreak: 'break-all' }}
      onClick={() => showDoc({ root: 'asis', path: file, title: `${file.split('/').pop()}:${line}` })}>
      {label ?? file}<Text span size="xs" c="dimmed" ff="monospace">:{line}</Text>
    </Anchor>
  );
}

/** 다른 아카이브 항목으로 이동 */
function ItemLink({ k, children }: { k: string; children: ReactNode }) {
  const go = useArchiveStore(s => s.go);
  return <Anchor component="button" type="button" size="xs" ff="monospace" ta="left" onClick={() => go(k)}>{children}</Anchor>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <Text size="xs" fw={700} w={72} style={{ flex: 'none' }} pt={1}>{label}</Text>
      <Box miw={0} flex={1}>{children}</Box>
    </Group>
  );
}

function Names({ items, empty = '-' }: { items: string[]; empty?: string }) {
  if (!items.length) return <Text size="xs" c="dimmed">{empty}</Text>;
  return <Group gap={4}>{items.map(n => <Code key={n} fz={11}>{n}</Code>)}</Group>;
}

/** 화면(JSP) 목록 — 많으면 접어 둔다 */
function Screens({ files }: { files: string[] }) {
  const [all, setAll] = useState(false);
  if (!files.length) return <Text size="xs" c="dimmed">-</Text>;
  const shown = all ? files : files.slice(0, 8);
  return (
    <Stack gap={0}>
      {shown.map(f => <Anchor key={f} component="button" type="button" size="xs" ff="monospace" ta="left" onClick={() => showDoc({ root: 'asis', path: f })}>{f}</Anchor>)}
      {files.length > shown.length && <Anchor component="button" type="button" size="xs" onClick={() => setAll(true)}>+ {files.length - shown.length}개 더</Anchor>}
    </Stack>
  );
}

/** 호출자: 파일별로 묶어 줄 번호·감싼 함수·부르는 방법·보내는 키 */
function Callers({ callers }: { callers: { file: string; line: number; fn?: string; via?: string; keys?: string[] }[] }) {
  const [all, setAll] = useState(false);
  const byFile = useMemo(() => {
    const m = new Map<string, typeof callers>();
    for (const c of callers) m.set(c.file, [...(m.get(c.file) || []), c]);
    return [...m.entries()];
  }, [callers]);
  if (!callers.length) return <Text size="xs" c="dimmed">찾지 못함</Text>;
  const shown = all ? byFile : byFile.slice(0, 10);
  return (
    <Stack gap={4}>
      <Text size="xs" c="dimmed">{byFile.length}개 파일 · {callers.length}곳</Text>
      {shown.map(([file, list]) => (
        <Box key={file}>
          <Anchor component="button" type="button" size="xs" ff="monospace" ta="left" onClick={() => showDoc({ root: 'asis', path: file })}>{file}</Anchor>
          {list.map((c, i) => (
            <Text key={i} size="xs" pl="md" c="dimmed" ff="monospace">
              :{c.line}{c.fn ? ` ${c.fn}()` : ''}{c.via ? ` → ${c.via}` : ''}{c.keys?.length ? ` { ${c.keys.join(', ')} }` : ''}
            </Text>
          ))}
        </Box>
      ))}
      {byFile.length > shown.length && <Anchor component="button" type="button" size="xs" onClick={() => setAll(true)}>+ {byFile.length - shown.length}개 파일 더</Anchor>}
    </Stack>
  );
}

/** 설명: LLM(학습 승인)이 채우거나 직접 고친다 */
function DescEditor({ k, desc }: { k: string; desc?: ArchiveDesc }) {
  const saveDesc = useArchiveStore(s => s.saveDesc);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try { await saveDesc(k, draft); setEditing(false); } catch (e) { toastError(e); }
    setSaving(false);
  };
  if (editing) return (
    <Stack gap={4}>
      <Textarea size="xs" autosize minRows={2} value={draft} onChange={e => setDraft(e.currentTarget.value)} placeholder="무엇을 하는지 한두 문장 (비우고 저장하면 지움)" />
      <Group gap={4}>
        <Button size="compact-xs" loading={saving} onClick={save}>저장</Button>
        <Button size="compact-xs" variant="subtle" onClick={() => setEditing(false)}>취소</Button>
      </Group>
    </Stack>
  );
  return (
    <Group gap={6} wrap="nowrap" align="flex-start">
      <Text size="xs" c={desc?.desc ? undefined : 'dimmed'} style={{ flex: 1 }}>
        {desc?.desc || '설명 없음 — JSP 분석 결과(프로필 개정안)를 승인하면 LLM이 채운 설명이 들어옵니다'}
        {desc?.desc && <Text span size="10px" c="dimmed"> ({desc.by === 'user' ? '직접 씀' : `LLM · ${desc.round ?? ''}`})</Text>}
      </Text>
      <Anchor component="button" type="button" size="xs" onClick={() => { setDraft(desc?.desc ?? ''); setEditing(true); }}>편집</Anchor>
    </Group>
  );
}

function TobeLine({ t }: { t?: ArchiveTobe }) {
  if (!t) return <Text size="xs" c="dimmed">미이관 — 코드 작성 태스크가 끝나면 기록됩니다</Text>;
  return (
    <Stack gap={0}>
      <Text size="xs">{t.tobe}</Text>
      <Text size="xs" c="dimmed" ff="monospace">{t.where}{t.where ? ' · ' : ''}{t.file} {t.phase?.toUpperCase()} · {fmt(t.at)}</Text>
    </Stack>
  );
}

const SRC_LABEL: Record<ParamSource, string> = { code: '코드', sql: 'SQL', caller: '호출자', form: '폼' };

/* ---------- RFC 파라미터 (API·RFC 탭 공용) ---------- */
function RfcCallDetail({ c }: { c: ArchiveRfcCall }) {
  const st = Object.entries(c.structures);
  return (
    <Stack gap={2}>
      <Group gap={6}><Loc file={c.file} line={c.line} label={`${short(c.cls)}.${c.method}()`} />{c.common && <Badge size="xs" variant="light" color="gray">공통 Import</Badge>}</Group>
      <Row label="Import"><Names items={c.imports} /></Row>
      {st.length > 0 && <Row label="Structure"><Stack gap={2}>{st.map(([k, v]) => <Text key={k} size="xs" ff="monospace">{k} {'{'} {v.join(', ')} {'}'}</Text>)}</Stack></Row>}
      {c.tablesIn.length > 0 && <Row label="입력 테이블"><Names items={c.tablesIn} /></Row>}
      <Row label="Export"><Names items={[...c.exports, ...c.exportStructures]} /></Row>
      {c.tablesOut.length > 0 && <Row label="출력 테이블"><Names items={c.tablesOut} /></Row>}
    </Stack>
  );
}

function SqlText({ sql }: { sql: ArchiveSql }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Anchor component="button" type="button" size="xs" onClick={() => setOpen(o => !o)}>{open ? 'SQL 접기' : 'SQL 보기'}</Anchor>
      {open && <Code block fz={11} mt={4} style={{ maxHeight: 320, overflow: 'auto' }}>{sql.text}</Code>}
    </>
  );
}

/* ---------- 항목별 내용 ---------- */
function ApiBody({ a }: { a: ArchiveApi }) {
  const v = useArchiveStore(s => s.view)!;
  const k = `api:${a.key}`;
  const desc = v.desc[k];
  const sqls = a.sqls.map(key => v.archive!.sqls.find(s => s.key === key)).filter(Boolean) as ArchiveSql[];
  const rfcs = a.rfcs.map(n => v.archive!.rfcs.find(r => r.name === n)).filter(Boolean) as ArchiveRfc[];
  return (
    <Stack gap="xs">
      <Row label="설명"><DescEditor k={k} desc={desc} /></Row>
      <Row label="위치">
        <Stack gap={2}>
          <Group gap={6}><Text size="xs" c="dimmed" w={28}>매핑</Text><Loc {...a.mapping} /></Group>
          <Group gap={6}><Text size="xs" c="dimmed" w={28}>처리</Text>{a.handler ? <Loc file={a.handler.file} line={a.handler.line} label={`${short(a.handler.cls)}.${a.handler.method}()`} /> : <Text size="xs" c="red">{a.handlerMissing}</Text>}</Group>
          {a.view && <Group gap={6}><Text size="xs" c="dimmed" w={28}>화면</Text><Loc file={a.view} line={1} /></Group>}
          {a.redirect && <Group gap={6}><Text size="xs" c="dimmed" w={28}>이동</Text><Code fz={11}>redirect {a.redirect}</Code></Group>}
          {!a.view && a.forward && <Group gap={6}><Text size="xs" c="dimmed" w={28}>화면</Text><Code fz={11}>{a.forward}</Code><Text size="xs" c="dimmed">(파일 못 찾음)</Text></Group>}
        </Stack>
      </Row>
      <Row label="Request">
        {a.params.length ? (
          <Table withRowBorders={false} verticalSpacing={1} horizontalSpacing={6} fz="xs">
            <Table.Tbody>
              {a.params.map(p => (
                <Table.Tr key={p.name}>
                  <Table.Td w={140}><Code fz={11}>{p.name}</Code></Table.Td>
                  <Table.Td w={150}><Group gap={2}>{p.from.map(f => <Badge key={f} size="xs" variant="light" color={f === 'caller' ? 'blue' : f === 'sql' ? 'grape' : f === 'form' ? 'cyan' : 'gray'}>{SRC_LABEL[f]}</Badge>)}{p.serverSet && <Badge size="xs" variant="outline" color="orange">서버가 채움</Badge>}</Group></Table.Td>
                  <Table.Td c="dimmed">{desc?.params?.[p.name] ?? ''}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        ) : <Text size="xs" c="dimmed">찾지 못함</Text>}
        {a.formFields.length > 0 && <Text size="xs" c="dimmed" mt={2}>폼 필드(참고): {a.formFields.join(', ')}</Text>}
      </Row>
      <Row label="Response">
        <Stack gap={2}>
          <Text size="xs">{a.type === 'ajax' ? 'JSON' : a.type === 'redirect' ? `redirect ${a.redirect}` : a.view ? `화면 ${a.view.split('/').pop()}` : a.type || '-'}{a.tx ? ' · 트랜잭션' : ''}</Text>
          {a.results.length > 0 && <Group gap={4}><Text size="xs" c="dimmed">결과 키</Text><Names items={a.results} /></Group>}
          {(a.messages.length > 0 || a.errors.length > 0) && <Group gap={4}><Text size="xs" c="dimmed">메시지</Text><Names items={a.messages} /><Names items={a.errors} empty="" /></Group>}
        </Stack>
      </Row>
      <Row label="Query">
        {sqls.length ? (
          <Stack gap={6}>
            {sqls.map(s => (
              <Box key={s.key}>
                <Group gap={6}><ItemLink k={`sql:${s.key}`}>{s.key}</ItemLink><Badge size="xs" variant="light" color="grape">{s.kind}</Badge><Text size="xs" c="dimmed">{s.tables.join(', ')}</Text></Group>
                <Group gap={6}><Loc file={s.file} line={s.line} /><SqlText sql={s} /></Group>
              </Box>
            ))}
          </Stack>
        ) : <Text size="xs" c="dimmed">없음</Text>}
      </Row>
      <Row label="RFC">
        {rfcs.length ? (
          <Stack gap="xs">
            {rfcs.map(r => (
              <Box key={r.name} pl={6} style={{ borderLeft: '2px solid var(--mantine-color-teal-4)' }}>
                <ItemLink k={`rfc:${r.name}`}>{r.name}</ItemLink>
                {r.calls.map((c, i) => <RfcCallDetail key={i} c={c} />)}
              </Box>
            ))}
          </Stack>
        ) : <Text size="xs" c="dimmed">없음</Text>}
      </Row>
      {a.calls.length > 0 && (
        <Row label="호출 사슬">
          <Stack gap={0}>{a.calls.map((c, i) => <Box key={i} pl={(c.depth ?? 1) * 10 - 10}><Loc file={c.file} line={c.line} label={`${short(c.cls)}.${c.method}()`} /></Box>)}</Stack>
        </Row>
      )}
      <Row label="호출자"><Callers callers={a.callers} /></Row>
      <Row label="화면"><Screens files={a.jsps} /></Row>
      <Row label="TO-BE"><TobeLine t={v.tobe[k]} /></Row>
    </Stack>
  );
}

function RfcBody({ r }: { r: ArchiveRfc }) {
  const v = useArchiveStore(s => s.view)!;
  const k = `rfc:${r.name}`;
  return (
    <Stack gap="xs">
      <Row label="설명"><DescEditor k={k} desc={v.desc[k]} /></Row>
      <Row label="파라미터"><Stack gap="xs">{r.calls.map((c, i) => <RfcCallDetail key={i} c={c} />)}</Stack></Row>
      <Row label="쓰는 API">{r.apis.length ? <Stack gap={0}>{r.apis.map(a => <ItemLink key={a} k={`api:${a}`}>{a}</ItemLink>)}</Stack> : <Text size="xs" c="dimmed">없음 (API에서 부르지 않거나 못 찾음)</Text>}</Row>
      <Row label="화면"><Screens files={r.jsps} /></Row>
      <Row label="TO-BE"><TobeLine t={v.tobe[k]} /></Row>
    </Stack>
  );
}

function SqlBody({ s }: { s: ArchiveSql }) {
  const v = useArchiveStore(st => st.view)!;
  const k = `sql:${s.key}`;
  return (
    <Stack gap="xs">
      <Row label="설명"><DescEditor k={k} desc={v.desc[k]} /></Row>
      <Row label="위치"><Loc file={s.file} line={s.line} /></Row>
      <Row label="종류"><Text size="xs">{s.kind}{s.paramType ? ` · parameter ${s.paramType}` : ''}{s.resultType ? ` · result ${s.resultType}` : ''}</Text></Row>
      <Row label="테이블"><Names items={s.tables} /></Row>
      <Row label="파라미터"><Names items={s.params} /></Row>
      <Row label="SQL"><Code block fz={11} style={{ maxHeight: 360, overflow: 'auto' }}>{s.text}</Code></Row>
      <Row label="부르는 곳">{s.usedBy.length ? <Stack gap={0}>{s.usedBy.map((u, i) => <Loc key={i} file={u.file} line={u.line} label={`${short(u.cls)}.${u.method}()`} />)}</Stack> : <Text size="xs" c="dimmed">찾지 못함</Text>}</Row>
      <Row label="쓰는 API">{s.apis.length ? <Stack gap={0}>{s.apis.map(a => <ItemLink key={a} k={`api:${a}`}>{a}</ItemLink>)}</Stack> : <Text size="xs" c="dimmed">없음</Text>}</Row>
      <Row label="화면"><Screens files={s.jsps} /></Row>
      <Row label="TO-BE"><TobeLine t={v.tobe[k]} /></Row>
    </Stack>
  );
}

function JsBody({ j }: { j: ArchiveJs }) {
  const v = useArchiveStore(s => s.view)!;
  const k = `js:${j.name}`;
  return (
    <Stack gap="xs">
      <Row label="설명"><DescEditor k={k} desc={v.desc[k]} /></Row>
      <Row label="정의">
        <Stack gap={0}>
          {j.defs.map((d, i) => <Group key={i} gap={6} wrap="nowrap"><Code fz={11}>{d.sig}</Code><Loc {...d} /></Group>)}
          {j.defs.length > 1 && <Text size="xs" c={j.sameBody ? 'teal' : 'orange'}>{j.sameBody ? `본문이 모두 같음 — 공통 함수로 합칠 후보` : `같은 이름, 본문 ${j.variants}가지 — 화면마다 다르게 고친 것`}</Text>}
        </Stack>
      </Row>
      <Row label="부르는 API">{j.apis.length ? <Stack gap={0}>{j.apis.map(a => <ItemLink key={a} k={`api:${a}`}>{a}</ItemLink>)}</Stack> : <Text size="xs" c="dimmed">없음</Text>}</Row>
      <Row label="호출자"><Callers callers={j.callers} /></Row>
      <Row label="TO-BE"><TobeLine t={v.tobe[k]} /></Row>
    </Stack>
  );
}

/* ---------- 목록 ---------- */
interface Item { k: string; title: string; badges: ReactNode; n: number; search: string; body: () => ReactNode }

function ItemList({ items }: { items: Item[] }) {
  const opened = useArchiveStore(s => s.opened);
  const setOpened = useArchiveStore(s => s.setOpened);
  const desc = useArchiveStore(s => s.view?.desc ?? {});
  const tobe = useArchiveStore(s => s.view?.tobe ?? {});
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [items]);
  if (!items.length) return <Text size="sm" c="dimmed" py="md">해당하는 항목이 없습니다</Text>;
  return (
    <>
      <Accordion multiple value={opened} onChange={setOpened} variant="separated" chevronPosition="left" styles={{ control: { paddingBlock: 2 }, content: { paddingTop: 4 } }}>
        {items.slice(0, limit).map(it => (
          <Accordion.Item key={it.k} value={it.k} id={`archive-${it.k}`}>
            <Accordion.Control>
              <Group gap={6} wrap="nowrap" miw={0}>
                <Text size="sm" ff="monospace" fw={600} truncate="end" miw={0}>{it.title}</Text>
                {it.badges}
                {tobe[it.k] && <Badge size="xs" color="green" variant="light">TO-BE</Badge>}
                <Box flex={1} />
                {desc[it.k]?.desc && <Text size="xs" c="dimmed" truncate="end" maw={360} visibleFrom="md">{desc[it.k].desc}</Text>}
              </Group>
            </Accordion.Control>
            {/* 펼친 항목만 그린다 (항목이 수천 개여도 가볍게) */}
            <Accordion.Panel>{opened.includes(it.k) && it.body()}</Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
      {items.length > limit && <Button variant="subtle" size="xs" mt="xs" onClick={() => setLimit(l => l + PAGE)}>{items.length - limit}개 더 보기</Button>}
    </>
  );
}

const usage = (n: number) => <Badge size="xs" variant="light" color={n >= 2 ? 'blue' : 'gray'}>화면 {n}</Badge>;

export function ArchivePanel({ active }: { active: boolean }) {
  const asis = useConfigStore(s => s.cfg.asis);
  const tobe = useConfigStore(s => s.cfg.tobe);
  const { view, loading, building, tab, query, load, build, setTab, setQuery } = useArchiveStore();
  const [sharedOnly, setSharedOnly] = useState(false);

  useEffect(() => { if (active) void load(); }, [active, asis, tobe, load]);

  const a = view?.archive;
  const lists = useMemo(() => {
    if (!a) return null;
    const api: Item[] = a.apis.map(x => ({
      k: `api:${x.key}`, title: x.key, n: x.jsps.length,
      search: [x.key, x.handler?.cls, x.handler?.method, ...x.sqls, ...x.rfcs, ...x.jsps, x.menuId].join(' '),
      badges: <>{x.type && <Badge size="xs" variant="outline" color={x.type === 'ajax' ? 'blue' : 'gray'}>{x.type}</Badge>}{usage(x.jsps.length)}{x.rfcs.length > 0 && <Badge size="xs" variant="light" color="teal">RFC {x.rfcs.length}</Badge>}{x.sqls.length > 0 && <Badge size="xs" variant="light" color="grape">SQL {x.sqls.length}</Badge>}{!x.handler && <Badge size="xs" color="red" variant="light">처리 못 찾음</Badge>}</>,
      body: () => <ApiBody a={x} />,
    }));
    const rfc: Item[] = a.rfcs.map(x => ({
      k: `rfc:${x.name}`, title: x.name, n: x.jsps.length,
      search: [x.name, ...x.calls.map(c => `${c.cls} ${c.method}`), ...x.apis].join(' '),
      badges: <>{usage(x.jsps.length)}<Badge size="xs" variant="light" color="gray">API {x.apis.length}</Badge></>,
      body: () => <RfcBody r={x} />,
    }));
    const sql: Item[] = a.sqls.map(x => ({
      k: `sql:${x.key}`, title: x.key, n: x.jsps.length,
      search: [x.key, ...x.tables, x.file, ...x.apis].join(' '),
      badges: <><Badge size="xs" variant="outline" color="grape">{x.kind}</Badge>{usage(x.jsps.length)}<Text size="xs" c="dimmed" truncate="end" maw={220}>{x.tables.join(', ')}</Text></>,
      body: () => <SqlBody s={x} />,
    }));
    const js: Item[] = a.js.map(x => ({
      k: `js:${x.name}`, title: x.defs[0]?.sig || x.name, n: Math.max(x.jsps.length, x.defs.length),
      search: [x.name, ...x.defs.map(d => d.file), ...x.apis].join(' '),
      badges: <><Badge size="xs" variant="light" color={x.scope === 'common' ? 'blue' : 'orange'}>{x.scope === 'common' ? '공통' : `중복 정의 ${x.defs.length}`}</Badge><Badge size="xs" variant="light" color="gray">호출 {x.callers.length}</Badge></>,
      body: () => <JsBody j={x} />,
    }));
    return { api, rfc, sql, js };
  }, [a]);

  const filtered = useMemo(() => {
    if (!lists) return null;
    const qs = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const f = (items: Item[]) => items
      .filter(it => (!sharedOnly || it.n >= 2) && qs.every(w => it.search.toLowerCase().includes(w) || it.k.toLowerCase().includes(w)))
      .sort((x, y) => y.n - x.n || x.title.localeCompare(y.title));
    return { api: f(lists.api), rfc: f(lists.rfc), sql: f(lists.sql), js: f(lists.js) };
  }, [lists, query, sharedOnly]);

  if (!asis.trim()) return <Text size="sm" c="dimmed">AS-IS 경로를 입력하면 아카이브를 볼 수 있습니다.</Text>;
  // 아직 안 읽었으면(탭을 처음 열 때) "없음" 안내 대신 로더
  if (!view) return <Group justify="center" py="xl">{loading || active ? <Loader size="sm" /> : null}</Group>;

  return (
    <Stack gap="sm">
      <Toolbar mb={0}>
        <TextInput size="xs" w={280} placeholder="검색: 경로·클래스·테이블·JSP" value={query} onChange={e => setQuery(e.currentTarget.value)} />
        <CheckField label="2곳 이상에서 쓰는 것만" value={sharedOnly} onChange={setSharedOnly} />
        <Toolbar.Spacer />
        {a && <Text size="xs" c="dimmed">{fmt(a.builtAt)} 기준 · 파일 {a.stats.files}개{a.stats.truncated ? ' (일부만)' : ''} · {(a.ms / 1000).toFixed(1)}s</Text>}
        <Button size="xs" variant="default" leftSection={<IconRefresh size={14} />} loading={building} onClick={build}>{a ? '다시 만들기' : '아카이브 만들기'}</Button>
      </Toolbar>
      {!a ? (
        <Alert color="blue" variant="light" title="아카이브가 아직 없습니다">
          <Text size="sm">
            AS-IS 소스를 훑어 여러 화면이 같이 쓰는 API·SQL·RFC·JS 함수를 모읍니다. LLM 없이 몇 초면 끝납니다.
            만들어 두면 분석·BE·FE 태스크마다 그 화면이 쓰는 항목만 골라 넣고, 이미 TO-BE에 옮긴 것은 재사용하게 합니다.
            (분석·BE·FE를 실행할 때 없으면 자동으로 만듭니다)
          </Text>
        </Alert>
      ) : filtered && (
        <Tabs value={tab} onChange={t => t && setTab(t as ArchiveTab)} keepMounted={false}>
          <Tabs.List mb="xs">
            <Tabs.Tab value="api">API <Text span size="xs" c="dimmed">{filtered.api.length}</Text></Tabs.Tab>
            <Tabs.Tab value="rfc">RFC <Text span size="xs" c="dimmed">{filtered.rfc.length}</Text></Tabs.Tab>
            <Tabs.Tab value="sql">SQL <Text span size="xs" c="dimmed">{filtered.sql.length}</Text></Tabs.Tab>
            <Tabs.Tab value="js">JS 함수 <Text span size="xs" c="dimmed">{filtered.js.length}</Text></Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="api"><ItemList items={filtered.api} /></Tabs.Panel>
          <Tabs.Panel value="rfc"><ItemList items={filtered.rfc} /></Tabs.Panel>
          <Tabs.Panel value="sql"><ItemList items={filtered.sql} /></Tabs.Panel>
          <Tabs.Panel value="js"><ItemList items={filtered.js} /></Tabs.Panel>
        </Tabs>
      )}
    </Stack>
  );
}
