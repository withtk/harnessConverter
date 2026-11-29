import { useEffect, useRef } from 'react';
import { ScrollPane } from '@/components';
import type { KeyedLine } from './useTaskLog';
import classes from './log.module.css';

/** 로그 줄 목록 — follow 면 새 줄이 올 때 맨 아래로 */
export function LogView({ lines, follow }: { lines: KeyedLine[]; follow: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (follow && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines, follow]);

  return (
    <ScrollPane ref={ref}>
      {lines.map(l => (
        <div key={l.key} className={l.kind ? classes[l.kind] : undefined}>{l.text}</div>
      ))}
    </ScrollPane>
  );
}
