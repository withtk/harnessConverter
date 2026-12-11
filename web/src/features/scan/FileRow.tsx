import { memo } from 'react';
import { Badge, Checkbox, Group } from '@mantine/core';
import type { FileEntry } from '@/api/types';
import { ListRow } from '@/components';
import { formatKB } from '@/lib/format';

interface Props {
  file: FileEntry;
  checked: boolean;
  onToggle: (rels: string[], on: boolean) => void;
  /** 오른쪽 상세에 보이는 파일 */
  focused: boolean;
  onFocus: (rel: string) => void;
  /** 마지막으로 통과한 분석 라운드 (예: 'r2') */
  analyzed?: string;
  /** 트리에서는 파일 이름만, 들여쓰기와 함께 */
  label?: string;
  depth?: number;
}

/** 행을 누르면 오른쪽에 상세, 체크박스는 분석할 파일 고르기. 파일 수천 개를 그려도 바뀐 행만 다시 그리도록 memo */
export const FileRow = memo(function FileRow({ file, checked, onToggle, focused, onFocus, analyzed, label, depth }: Props) {
  return (
    <ListRow
      depth={depth}
      selected={focused}
      onClick={() => onFocus(file.rel)}
      leading={
        <Checkbox
          size="xs"
          aria-label={`${file.rel} 선택`}
          checked={checked}
          onClick={e => e.stopPropagation()}
          onChange={e => onToggle([file.rel], e.currentTarget.checked)}
        />
      }
      meta={
        <Group gap={4} wrap="nowrap" component="span">
          {!!file.includedCount && (
            <Badge size="xs" variant="light" color="gray" tt="none" title={`include 조각 — 이 파일을 불러 쓰는 파일 ${file.includedCount}개`}>
              조각
            </Badge>
          )}
          {file.entryBy?.includes('route') && (
            <Badge size="xs" variant="light" color="teal" tt="none" title={`라우트·매핑·EventBus 수신 등록문 ${file.entries}개`}>
              라우트 {file.entries}
            </Badge>
          )}
          {file.entryBy?.includes('profile') && (
            <Badge size="xs" variant="light" color="blue" tt="none" title={'프로필 "8. 진입점 파일"에 있는 소스'}>
              프로필
            </Badge>
          )}
          {analyzed && <Badge size="xs" variant="light" color="violet" tt="none">분석 {analyzed.toUpperCase()}</Badge>}
          <span>{formatKB(file.size)}</span>
        </Group>
      }
      title={file.rel}
    >
      {label ?? file.rel}
    </ListRow>
  );
});
