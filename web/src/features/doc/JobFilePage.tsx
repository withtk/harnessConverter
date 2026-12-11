import { useEffect, useState } from 'react';
import { Code, Stack, Tabs, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import { Markdown, ScrollPane } from '@/components';
import { showDoc } from './docStore';

/** 실행 결과 폴더의 md 하나를 팝업에서 보기 (읽기 전용): 보기 | 원문 */
export function JobFilePage({ jobId, rel }: { jobId: string; rel: string }) {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    harnessApi.file(jobId, rel).then(f => setContent(f.content), e => setError((e as Error).message));
  }, [jobId, rel]);
  return (
    <Stack gap="xs">
      <Text size="xs" c="dimmed">결과 파일 <Code>{rel}</Code> · 읽기 전용</Text>
      <Tabs defaultValue="view" keepMounted={false}>
        <Tabs.List mb="xs">
          <Tabs.Tab value="view">보기</Tabs.Tab>
          <Tabs.Tab value="raw">원문</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="view">
          <div style={{ height: '60vh', overflow: 'auto', paddingRight: 6 }}>
            {content != null ? <Markdown onOpenPath={p => showDoc({ root: 'asis', path: p })}>{content}</Markdown> : <Text size="sm" c="dimmed">{error || '불러오는 중…'}</Text>}
          </div>
        </Tabs.Panel>
        <Tabs.Panel value="raw">
          <ScrollPane as="pre" height="60vh">{content ?? error}</ScrollPane>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
