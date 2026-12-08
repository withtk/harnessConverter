import type { ReactNode } from 'react';
import { Paper, type PaperProps } from '@mantine/core';
import classes from './list.module.css';

function Empty({ children }: { children: ReactNode }) {
  return <div className={classes.empty}>{children}</div>;
}

interface Props extends PaperProps {
  children?: ReactNode;
  /** 값이 있으면 목록 끝에 빈 상태 안내를 보여 준다 */
  empty?: ReactNode;
}

/** 테두리 있는 스크롤 목록 상자 — ListRow 를 담는다 */
export function ListPanel({ children, empty, mah = '60vh', className, ...rest }: Props) {
  return (
    <Paper withBorder radius="md" mah={mah} className={className ? `${classes.panel} ${className}` : classes.panel} {...rest}>
      {children}
      {empty ? <Empty>{empty}</Empty> : null}
    </Paper>
  );
}
ListPanel.Empty = Empty;
