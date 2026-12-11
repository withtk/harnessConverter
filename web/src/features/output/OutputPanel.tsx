import { useState } from 'react';
import { Button, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import { CheckField, ListPanel, ListRow, ScrollPane, SplitPane, Toolbar } from '@/components';
import { toastError } from '@/lib/notify';
import { useJobStore } from '../job';
import { useDocStore } from '../doc/docStore';
import { useOutputTree } from './useOutputTree';

export function OutputPanel({ active }: { active: boolean }) {
  const job = useJobStore(s => s.job);
  const { files, reload } = useOutputTree(active);
  const [changedOnly, setChangedOnly] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [content, setContent] = useState('');

  const list = changedOnly ? files.filter(f => f.changed) : files;

  const open = async (rel: string) => {
    if (!job) return;
    setSelected(rel);
    // md 는 언제나 문서 팝업으로 (렌더링해서 보기 · 원문)
    if (/\.(md|markdown)$/i.test(rel)) return void useDocStore.getState().open({ type: 'jobfile', jobId: job.id, rel });
    try {
      setContent((await harnessApi.file(job.id, rel)).content);
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <>
      <Toolbar>
        <CheckField label="이번 작업에서 바뀐 파일만" value={changedOnly} onChange={setChangedOnly} />
        <Text size="xs" c="dimmed">{job ? `${job.config.outDir || job.config.tobe} · ${list.length}개` : ''}</Text>
        <Toolbar.Spacer />
        <Button variant="default" size="xs" onClick={reload} disabled={!job}>새로고침</Button>
      </Toolbar>
      <SplitPane
        left={
          <ListPanel
            mah="62vh"
            empty={!job ? '분석을 실행하면 결과 폴더의 파일이 보입니다' : !list.length && '파일이 없습니다'}
          >
            {list.map(f => (
              <ListRow key={f.rel} meta={f.changed ? '●' : ''} title={f.rel} selected={f.rel === selected} onClick={() => open(f.rel)}>
                {f.rel}
              </ListRow>
            ))}
          </ListPanel>
        }
        right={<ScrollPane as="pre">{content}</ScrollPane>}
      />
    </>
  );
}
