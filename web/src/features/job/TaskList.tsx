import { ListPanel, ListRow, StatusBadge } from '@/components';
import { elapsed } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { useJobRunning, useJobStore } from './jobStore';

export function TaskList() {
  const tasks = useJobStore(s => s.job?.tasks);
  const curTask = useJobStore(s => s.curTask);
  const selectTask = useJobStore(s => s.selectTask);
  const now = useNow(useJobRunning()); // 실행 중이면 경과 시간을 1초마다 갱신

  return (
    <ListPanel mah="62vh" empty={!tasks?.length && '실행한 작업이 없습니다'}>
      {tasks?.map(t => (
        <ListRow
          key={t.id}
          leading={<StatusBadge status={t.status} />}
          meta={elapsed(t.startedAt, t.endedAt, now)}
          title={t.file}
          selected={t.id === curTask}
          onClick={() => selectTask(t.id)}
        >
          {t.file}
        </ListRow>
      ))}
    </ListPanel>
  );
}
