import { memo } from 'react';
import { Badge, Checkbox, Group } from '@mantine/core';
import type { CodeFileState, FileEntry } from '@/api/types';
import { ListRow } from '@/components';
import { formatKB } from '@/lib/format';
import { codeStage, feStale, STAGE_BADGE } from './codeStage';

interface Props {
  file: FileEntry;
  checked: boolean;
  onToggle: (rels: string[], on: boolean) => void;
  /** 오른쪽 상세에 보이는 파일 */
  focused: boolean;
  onFocus: (rel: string) => void;
  /** 마지막으로 통과한 분석 라운드 (예: 'r2') */
  analyzed?: string;
  /** 코드 작성 단계별 기록 */
  code?: CodeFileState;
  /** 트리에서는 파일 이름만, 들여쓰기와 함께 */
  label?: string;
  depth?: number;
}

/** 행을 누르면 오른쪽에 상세, 체크박스는 실행할 파일 고르기. 파일 수천 개를 그려도 바뀐 행만 다시 그리도록 memo */
export const FileRow = memo(function FileRow({ file, checked, onToggle, focused, onFocus, analyzed, code, label, depth }: Props) {
  const stage = codeStage(code);
  const badge = stage !== 'none' ? STAGE_BADGE[stage] : null;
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
            <Badge size="xs" variant="light" color="gray" tt="none" title={`include 조각 — 이 파일을 불러 쓰는 JSP ${file.includedCount}개`}>
              조각
            </Badge>
          )}
          {analyzed && <Badge size="xs" variant="light" color="violet" tt="none">분석 {analyzed.toUpperCase()}</Badge>}
          {badge && <Badge size="xs" variant="light" color={badge.color} tt="none" title={badge.title}>{badge.label}</Badge>}
          {feStale(code) && <Badge size="xs" variant="outline" color="gray" tt="none" title="FE를 한 뒤에 BE를 다시 실행했습니다. 새 BE 묶음을 삽입한 뒤 FE도 다시 실행하세요">FE 다시</Badge>}
          <span>{formatKB(file.size)}</span>
        </Group>
      }
      title={file.rel}
    >
      {label ?? file.rel}
    </ListRow>
  );
});
