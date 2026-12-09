import { useState } from 'react';
import { Button, Group, Loader, Text } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { storage } from '@/lib/storage';
import { useJobRunning, useJobStore } from './jobStore';
import { useTaskLog } from './useTaskLog';
import classes from './log.module.css';

const SHOW_LINES = 4;

/** 실행 중인 태스크 하나의 마지막 몇 줄 (로그 창에서 보고 있는 것, 없으면 첫 번째 실행 중인 것) */
function Tail({ jobId, tid }: { jobId: string; tid: string }) {
  const lines = useTaskLog(jobId, tid, false).filter(l => l.text.trim());
  const tail = lines.slice(-SHOW_LINES);
  return (
    <div className={classes.tail}>
      {tail.length ? tail.map(l => (
        <div key={l.key} className={`${classes.tailLine} ${l.kind ? classes[l.kind] : ''}`}>{l.text}</div>
      )) : <div className={`${classes.tailLine} ${classes.dim}`}>로그를 기다리는 중…</div>}
    </div>
  );
}

/** 본문 위: 실행 중일 때 실시간 로그 몇 줄. 화면을 가리지 않고, 누르면 전체 실행 로그 창 */
export function LiveLog() {
  const job = useJobStore(s => s.job);
  const curTask = useJobStore(s => s.curTask);
  const running = useJobRunning();
  const openRun = useUiStore(s => s.openRun);
  const [folded, setFoldedState] = useState(() => storage.get<boolean>('liveLogFolded', false));
  const setFolded = (v: boolean) => { storage.set('liveLogFolded', v); setFoldedState(v); };
  if (!running || !job) return null;

  const list = job.tasks.filter(t => t.status === 'running');
  const t = list.find(x => x.id === curTask) ?? list[0];
  const name = t ? (t.role === 'merge' ? '종합' : t.file) : '대기 중';

  return (
    <div className={classes.live}>
      <Group gap="xs" wrap="nowrap" justify="space-between">
        <Group gap={6} wrap="nowrap" miw={0}>
          <Loader size={10} />
          <Text size="xs" fw={700} style={{ flex: 'none' }}>실시간 로그</Text>
          <Text size="xs" c="dimmed" ff="monospace" truncate="end">
            {name}{list.length > 1 ? ` 외 ${list.length - 1}개 실행 중` : ''}
          </Text>
        </Group>
        <Group gap={4} wrap="nowrap" style={{ flex: 'none' }}>
          <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setFolded(!folded)}>{folded ? '펼치기' : '접기'}</Button>
          <Button size="compact-xs" variant="light" onClick={openRun}>전체 로그</Button>
        </Group>
      </Group>
      {!folded && t && <Tail key={t.id} jobId={job.id} tid={t.id} />}
    </div>
  );
}
