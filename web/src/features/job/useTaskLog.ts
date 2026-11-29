import { useEffect, useRef, useState } from 'react';
import { harnessApi } from '@/api/endpoints';
import { toastError } from '@/lib/notify';
import { formatLog, type LogLine } from './formatLog';
import { subscribeLog } from './jobStore';

const MAX_LINES = 4000;
let seq = 0;
export type KeyedLine = LogLine & { key: number };

const keyed = (lines: LogLine[]): KeyedLine[] => lines.map(l => ({ ...l, key: seq++ }));
const cap = (lines: KeyedLine[]) => (lines.length > MAX_LINES ? lines.slice(-MAX_LINES) : lines);

/** 선택한 태스크의 로그: 지금까지 쌓인 로그를 받아 오고, 이후 줄은 실시간으로 덧붙인다 */
export function useTaskLog(jobId: string | undefined, tid: string | null, raw: boolean) {
  const [lines, setLines] = useState<KeyedLine[]>([]);
  const pending = useRef<LogLine[]>([]);
  const frame = useRef(0);

  useEffect(() => {
    setLines([]);
    if (!jobId || !tid) return;
    let loaded = false;
    let alive = true;

    // 줄이 빠르게 쏟아져도 한 프레임에 한 번만 그린다
    const flush = () => {
      frame.current = 0;
      const add = keyed(pending.current);
      pending.current = [];
      setLines(prev => cap([...prev, ...add]));
    };

    const unsubscribe = subscribeLog(m => {
      if (m.tid !== tid) return;
      if (m.type === 'reset') {
        pending.current = [];
        setLines([]);
        return;
      }
      if (!loaded) return; // 받아 오는 중에 온 줄은 받아 온 로그에 이미 들어 있다
      pending.current.push(...formatLog(m.entry, raw));
      if (!frame.current) frame.current = requestAnimationFrame(flush);
    });

    harnessApi
      .taskLog(jobId, tid)
      .then(entries => {
        if (!alive) return;
        loaded = true;
        setLines(cap(keyed(entries.flatMap(e => formatLog(e, raw)))));
      })
      .catch(toastError);

    return () => {
      alive = false;
      unsubscribe();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      pending.current = [];
    };
  }, [jobId, tid, raw]);

  return lines;
}
