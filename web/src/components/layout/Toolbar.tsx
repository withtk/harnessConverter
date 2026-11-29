import type { ReactNode } from 'react';
import { Box, Group, type GroupProps } from '@mantine/core';

/** 가로 도구 막대 — 넘치면 줄바꿈. <Toolbar.Spacer/> 뒤는 오른쪽 정렬 */
export function Toolbar({ children, ...rest }: GroupProps & { children: ReactNode }) {
  return (
    <Group gap="xs" wrap="wrap" align="center" mb="sm" {...rest}>
      {children}
    </Group>
  );
}
Toolbar.Spacer = function Spacer() {
  return <Box flex={1} />;
};
