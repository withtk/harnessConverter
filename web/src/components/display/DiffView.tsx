import { useMemo } from 'react';
import { Text } from '@mantine/core';
import { diffLines } from '@/lib/diff';
import classes from './display.module.css';

/** 줄 단위 비교: 추가 초록, 삭제 빨강 */
export function DiffView({ before, after, height = '56vh' }: { before: string; after: string; height?: string }) {
  const rows = useMemo(() => diffLines(before, after), [before, after]);
  const added = rows.filter(r => r.op === '+').length, removed = rows.filter(r => r.op === '-').length;
  return (
    <>
      <Text size="xs" c="dimmed" mb={4}>
        <Text span c="green" inherit>+{added}줄</Text> · <Text span c="red" inherit>−{removed}줄</Text>
        {!added && !removed && ' · 바뀐 줄 없음'}
      </Text>
      <div className={classes.scrollPane} style={{ height, whiteSpace: 'normal' }}>
        {rows.map((r, i) => (
          <div key={i} className={classes.diffRow} data-op={r.op}>
            <span className={classes.diffMark}>{r.op === '=' ? ' ' : r.op}</span>
            <span className={classes.diffText}>{r.text || ' '}</span>
          </div>
        ))}
      </div>
    </>
  );
}
