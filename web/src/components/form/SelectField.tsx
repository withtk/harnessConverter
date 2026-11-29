import { Select, type SelectProps } from '@mantine/core';
import { HelpLabel } from './HelpLabel';
import type { FieldProps } from './types';

export interface Option<V extends string> {
  value: V;
  label: string;
}

type Props<V extends string> = FieldProps<V> &
  Omit<SelectProps, 'value' | 'onChange' | 'label' | 'data'> & { options: readonly Option<V>[] };

export function SelectField<V extends string>({ label, help, value, onChange, options, ...rest }: Props<V>) {
  return (
    <Select
      allowDeselect={false}
      checkIconPosition="right"
      {...rest}
      data={options as Option<V>[]}
      label={label && <HelpLabel label={label} help={help} />}
      value={value}
      onChange={v => v != null && onChange(v as V)}
    />
  );
}
