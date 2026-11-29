import { Checkbox, type CheckboxProps } from '@mantine/core';
import { HelpLabel } from './HelpLabel';
import type { FieldProps } from './types';

type Props = FieldProps<boolean> & Omit<CheckboxProps, 'checked' | 'value' | 'onChange' | 'label'>;

export function CheckField({ label, help, value, onChange, ...rest }: Props) {
  return (
    <Checkbox
      size="sm"
      {...rest}
      label={label && <HelpLabel label={label} help={help} />}
      checked={value}
      onChange={e => onChange(e.currentTarget.checked)}
    />
  );
}
