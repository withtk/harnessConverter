import { useState } from 'react';
import { Text } from '@mantine/core';
import { CheckField, Toolbar } from '@/components';
import { useJobStore } from './jobStore';
import { useTaskLog } from './useTaskLog';
import { LogView } from './LogView';

/** 선택한 태스크의 로그 + 보기 옵션 */
export function LogPanel() {
  const jobId = useJobStore(s => s.job?.id);
  const curTask = useJobStore(s => s.curTask);
  const file = useJobStore(s => s.job?.tasks.find(t => t.id === s.curTask)?.file);
  const [raw, setRaw] = useState(false);
  const [follow, setFollow] = useState(true);
  const lines = useTaskLog(jobId, curTask, raw);

  return (
    <>
      <Toolbar mb={6} wrap="nowrap">
        <Text size="xs" c="dimmed" truncate="end" title={file}>{file ?? '태스크를 선택하세요'}</Text>
        <Toolbar.Spacer />
        <CheckField size="xs" label="원시 로그" value={raw} onChange={setRaw} />
        <CheckField size="xs" label="자동 스크롤" value={follow} onChange={setFollow} />
      </Toolbar>
      <LogView lines={lines} follow={follow} />
    </>
  );
}
