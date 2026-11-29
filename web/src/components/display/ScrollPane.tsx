import { forwardRef, type ReactNode } from 'react';
import classes from './display.module.css';

interface Props {
  children?: ReactNode;
  height?: string;
  /** pre: 내용을 그대로(파일 보기), div: 줄 단위 요소(로그) */
  as?: 'pre' | 'div';
}

/** 고정 높이 고정폭 글꼴 스크롤 상자 — 로그·파일 내용 보기 */
export const ScrollPane = forwardRef<HTMLDivElement, Props>(function ScrollPane(
  { children, height = '62vh', as = 'div' },
  ref,
) {
  const Tag = as as 'div';
  return (
    <Tag ref={ref} className={classes.scrollPane} style={{ height }}>
      {children}
    </Tag>
  );
});
