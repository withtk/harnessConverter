import type { ReactNode } from 'react';
import type { HelpKey } from '@/content/help';

/** 모든 입력 컴포넌트 공통: 값과 변경 콜백을 값 그대로 주고받는다 (@mantine/form getInputProps 와도 호환) */
export interface FieldProps<V> {
  label?: ReactNode;
  help?: HelpKey;
  value: V;
  onChange: (value: V) => void;
}
