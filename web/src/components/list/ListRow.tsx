import { memo, type ReactNode } from 'react';
import classes from './list.module.css';

interface Props {
  /** 앞쪽 아이콘·체크박스·배지 */
  leading?: ReactNode;
  /** 본문(경로) — 고정폭, 길면 말줄임 */
  children: ReactNode;
  /** 오른쪽 보조 정보 */
  meta?: ReactNode;
  title?: string;
  selected?: boolean;
  onClick?: () => void;
  /** 체크박스 행은 label 로 감싸 행 어디를 눌러도 토글되게 */
  as?: 'div' | 'label';
  /** 트리 깊이 — 한 단계에 16px 들여쓰기 */
  depth?: number;
  /** 폴더 행처럼 모양을 조금 다르게 */
  variant?: 'folder';
}

export const ListRow = memo(function ListRow({ leading, children, meta, title, selected, onClick, as = 'div', depth, variant }: Props) {
  const Tag = as;
  return (
    <Tag
      className={classes.row}
      data-selected={selected || undefined}
      data-variant={variant}
      style={depth ? { paddingLeft: 10 + depth * 16 } : undefined}
      data-clickable={onClick || as === 'label' ? true : undefined}
      onClick={onClick}
    >
      {leading != null && <span className={classes.leading}>{leading}</span>}
      <span className={classes.path} title={title}>{children}</span>
      {meta != null && meta !== '' && <span className={classes.meta}>{meta}</span>}
    </Tag>
  );
});
