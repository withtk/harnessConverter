import type { CSSProperties, ReactNode } from 'react';
import { Paper } from '@mantine/core';
import classes from './display.module.css';

export type KeyValueItem = [label: ReactNode, value: string, hint?: string];

interface Props {
  items: KeyValueItem[];
  labelWidth?: CSSProperties['minWidth'];
  /** 값이 길면 말줄임 대신 줄바꿈 */
  wrap?: boolean;
}

/** 요약 상자: [라벨, 값, (보조 설명)] 줄 목록. 값이 길면 말줄임하고 전체는 툴팁으로 (wrap 이면 줄바꿈) */
export function KeyValueList({ items, labelWidth = 56, wrap }: Props) {
  return (
    <Paper withBorder radius="md" px="sm" py={8} bg="var(--mantine-color-body)">
      {items.map(([k, v, hint], i) => (
        <div className={classes.kv} key={i} data-wrap={wrap || undefined}>
          <span className={classes.kvLabel} style={{ minWidth: labelWidth }}>{k}</span>
          <span className={classes.kvBody}>
            <span className={classes.kvValue} title={wrap ? undefined : v}>{v}</span>
            {hint && <span className={classes.kvHint} title={wrap ? undefined : hint}>{hint}</span>}
          </span>
        </div>
      ))}
    </Paper>
  );
}
