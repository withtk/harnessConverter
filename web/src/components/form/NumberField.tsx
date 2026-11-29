import { NumberInput, type NumberInputProps } from '@mantine/core';
import { HelpLabel } from './HelpLabel';
import type { FieldProps } from './types';

// 입력 중 빈 칸을 허용하려고 문자열도 받는다. 숫자로 바꾸는 건 쓰는 쪽에서 (lib/format toNumber)
type Props = FieldProps<number | string> & Omit<NumberInputProps, 'value' | 'onChange' | 'label'>;

export function NumberField({ label, help, value, onChange, ...rest }: Props) {
  return (
    <NumberInput
      allowDecimal={false}
      {...rest}
      label={label && <HelpLabel label={label} help={help} />}
      value={value}
      onChange={v => onChange(v)}
    />
  );
}
