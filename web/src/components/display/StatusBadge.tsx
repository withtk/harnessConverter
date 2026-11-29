import { Badge, type BadgeProps } from '@mantine/core';
import type { TaskStatus } from '@/api/types';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  queued: '대기',
  running: '실행 중',
  done: '완료',
  failed: '실패',
  'verify-failed': '검증 실패',
  stopped: '중지',
};

const COLOR: Record<TaskStatus, string> = {
  queued: 'gray',
  running: 'yellow',
  done: 'green',
  failed: 'red',
  'verify-failed': 'red',
  stopped: 'gray',
};

interface Props extends Omit<BadgeProps, 'color'> {
  status: TaskStatus | null;
  /** 기본은 상태 이름 */
  label?: string;
}

/** 작업·태스크 상태 배지 — status 가 null 이면 회색 */
export function StatusBadge({ status, label, ...rest }: Props) {
  return (
    <Badge variant="outline" size="sm" radius="xl" color={status ? COLOR[status] : 'gray'} tt="none" fw={500} {...rest}>
      {label ?? (status ? STATUS_LABEL[status] : '')}
    </Badge>
  );
}
