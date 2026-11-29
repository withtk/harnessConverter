import type { ReactNode } from 'react';
import classes from './layout.module.css';

/** 왼쪽 목록 / 오른쪽 상세 2단 — 좁은 화면에선 위아래로 */
export function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className={classes.split}>
      <div>{left}</div>
      <div>{right}</div>
    </div>
  );
}
