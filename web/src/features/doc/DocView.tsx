import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActionIcon, Button, Code, CopyButton, Group, Stack, Tabs, Text, Tooltip } from '@mantine/core';
import { IconCheck, IconCopy } from '@/components/icons';
import { harnessApi } from '@/api/endpoints';
import type { DocContent, DocRef } from '@/api/types';
import { Markdown, ScrollPane, TextAreaField } from '@/components';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';
import { showDoc } from './docStore';

export interface ExtraTab {
  value: string;
  label: string;
  node: ReactNode;
}

interface Props {
  docRef: DocRef;
  /** 보기·원문·편집 뒤에 붙는 탭 (예: 프로필 검증) */
  extraTabs?: ExtraTab[];
  /** 문서가 없을 때 안내 */
  emptyText?: string;
  height?: string;
  /** 제목·경로 줄 숨김 (라운드 팝업 안에 넣을 때) */
  bare?: boolean;
  onSaved?: (d: DocContent) => void;
  /** 하단 버튼 줄에 더 넣을 것 */
  footer?: ReactNode;
  /** 바깥에서 다시 읽게 할 때 바꾸는 값 */
  reloadKey?: unknown;
}

const fmt = (ts: number) => new Date(ts).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'medium' });

/** md 문서 하나: 보기(렌더링) | 원문 | 편집. AS-IS 파일 등 md 가 아니면 원문만 */
export function DocView({ docRef, extraTabs = [], emptyText, height = '56vh', bare, onSaved, footer, reloadKey }: Props) {
  const tobe = useConfigStore(s => s.cfg.tobe);
  const asis = useConfigStore(s => s.cfg.asis);
  const [doc, setDoc] = useState<DocContent | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const md = /\.(md|markdown)$/i.test(docRef.path);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await harnessApi.doc(docRef, tobe, asis);
      setDoc(d); setError('');
    } catch (e) {
      setDoc(null); setError((e as Error).message);
    }
    setLoading(false);
  }, [docRef.root, docRef.path, tobe, asis]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(); }, [load, reloadKey]);
  useEffect(() => { setTab(md ? 'view' : 'raw'); }, [docRef.root, docRef.path, md]);

  const startEdit = () => { setDraft(doc?.content ?? ''); setTab('edit'); };
  const save = async () => {
    setSaving(true);
    try {
      const d = await harnessApi.saveDoc(docRef, tobe, asis, draft);
      setDoc(d); setTab('view'); toast('저장했습니다'); onSaved?.(d);
    } catch (e) { toastError(e); }
    setSaving(false);
  };
  const editing = tab === 'edit';
  const dirty = editing && draft !== doc?.content;

  return (
    <Stack gap="xs">
      {!bare && (
        <Group gap={6} wrap="nowrap" miw={0}>
          <Text size="xs" c="dimmed" style={{ flex: 'none' }}>파일</Text>
          <Code style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={doc?.abs}>{doc?.abs ?? docRef.path}</Code>
          {doc && (
            <CopyButton value={doc.abs}>
              {({ copied, copy }) => (
                <Tooltip label={copied ? '복사했습니다' : '경로 복사'}>
                  <ActionIcon variant="subtle" size="sm" onClick={copy} aria-label="경로 복사">{copied ? <IconCheck size={14} /> : <IconCopy size={14} />}</ActionIcon>
                </Tooltip>
              )}
            </CopyButton>
          )}
          {doc && <Text size="xs" c="dimmed" style={{ flex: 'none' }}>수정 {fmt(doc.mtime)}{doc.editable ? '' : ' · 읽기 전용'}</Text>}
        </Group>
      )}
      <Tabs value={tab} onChange={t => { if (t === 'edit') startEdit(); else setTab(t); }} keepMounted={false}>
        <Tabs.List mb="xs">
          {md && <Tabs.Tab value="view">보기</Tabs.Tab>}
          <Tabs.Tab value="raw">원문</Tabs.Tab>
          {doc?.editable && <Tabs.Tab value="edit">편집</Tabs.Tab>}
          {extraTabs.map(t => <Tabs.Tab key={t.value} value={t.value}>{t.label}</Tabs.Tab>)}
        </Tabs.List>
        {md && (
          <Tabs.Panel value="view">
            <div style={{ height, overflow: 'auto', paddingRight: 6 }}>
              {doc ? <Markdown links={doc.asisLinks} onOpenPath={p => showDoc({ root: 'asis', path: p })}>{doc.content}</Markdown>
                : <Text size="sm" c="dimmed">{loading ? '불러오는 중…' : emptyText ?? error}</Text>}
            </div>
          </Tabs.Panel>
        )}
        <Tabs.Panel value="raw">
          <ScrollPane as="pre" height={height}>{doc ? doc.content : loading ? '불러오는 중…' : emptyText ?? error}</ScrollPane>
        </Tabs.Panel>
        <Tabs.Panel value="edit">
          <TextAreaField value={draft} onChange={setDraft} autosize={false} styles={{ input: { height } }} aria-label="문서 편집" />
        </Tabs.Panel>
        {extraTabs.map(t => <Tabs.Panel key={t.value} value={t.value}>{t.node}</Tabs.Panel>)}
      </Tabs>
      <Group justify="flex-end" gap="xs">
        {footer}
        {editing ? (
          <>
            <Button variant="default" onClick={() => setTab('view')}>취소</Button>
            <Button loading={saving} disabled={!dirty} onClick={save}>저장</Button>
          </>
        ) : (
          <Button variant="default" loading={loading} onClick={() => void load()}>다시 읽기</Button>
        )}
      </Group>
    </Stack>
  );
}
