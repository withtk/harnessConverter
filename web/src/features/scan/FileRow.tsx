import { memo } from 'react';
import { Badge, Checkbox, Group } from '@mantine/core';
import type { CodeFileState, FileEntry } from '@/api/types';
import { ListRow } from '@/components';
import { formatKB } from '@/lib/format';
import { codeStage, feStale, openHandoff, STAGE_BADGE } from './codeStage';

interface Props {
  file: FileEntry;
  checked: boolean;
  onToggle: (rels: string[], on: boolean) => void;
  /** 마지막 학습 라운드 (예: 'r2') */
  learned?: string;
  /** 학습 모드: FE까지 끝난 파일 */
  migrated?: boolean;
  /** 코드 작성 모드: 단계별 기록 (있으면 migrated 대신 단계 배지) */
  code?: CodeFileState;
  /** 트리에서는 파일 이름만, 들여쓰기와 함께 */
  label?: string;
  depth?: number;
}

/** 파일 수천 개를 그려도 바뀐 행만 다시 그리도록 memo */
export const FileRow = memo(function FileRow({ file, checked, onToggle, learned, migrated, code, label, depth }: Props) {
  const stage = codeStage(code);
  const badge = stage !== 'none' ? STAGE_BADGE[stage] : null;
  return (
    <ListRow
      as="label"
      depth={depth}
      leading={<Checkbox size="xs" checked={checked} onChange={e => onToggle([file.rel], e.currentTarget.checked)} />}
      meta={
        <Group gap={4} wrap="nowrap" component="span">
          {!!file.includedCount && (
            <Badge
              size="xs" variant="light" color="gray" tt="none"
              title={`include 조각 — 이 파일을 불러 쓰는 JSP ${file.includedCount}개:\n${file.includedBy!.join('\n')}${file.includedCount > file.includedBy!.length ? '\n…' : ''}`}
            >
              조각
            </Badge>
          )}
          {learned && <Badge size="xs" variant="light" color="violet" tt="none">학습됨 {learned.toUpperCase()}</Badge>}
          {code === undefined && migrated && <Badge size="xs" variant="light" color="green" tt="none">이관됨</Badge>}
          {badge && (stage === 'legacy' ? (
            <Badge size="xs" variant="light" color={badge.color} tt="none" title={badge.title}>{badge.label}</Badge>
          ) : (
            // 행이 label 이라 누르면 체크가 바뀌지 않게 막고 인계 문서를 연다
            <Badge
              size="xs" variant="light" color={badge.color} tt="none" title={badge.title}
              component="button" type="button" style={{ cursor: 'pointer', border: 0 }}
              onClick={e => { e.preventDefault(); e.stopPropagation(); openHandoff(file.rel); }}
            >
              {badge.label}
            </Badge>
          ))}
          {feStale(code) && <Badge size="xs" variant="outline" color="gray" tt="none" title="FE를 한 뒤에 BE를 다시 실행했습니다. BE 확인 후 FE도 다시 실행하세요">FE 다시</Badge>}
          <span>{formatKB(file.size)}</span>
        </Group>
      }
      title={file.rel}
    >
      {label ?? file.rel}
    </ListRow>
  );
});
