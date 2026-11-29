import { TextInput, type TextInputProps } from '@mantine/core';
import { HelpLabel } from './HelpLabel';
import type { FieldProps } from './types';
import classes from './form.module.css';

type Props = FieldProps<string> & Omit<TextInputProps, 'value' | 'onChange' | 'label'> & { mono?: boolean };

export function TextField({ label, help, value, onChange, mono, classNames, ...rest }: Props) {
  return (
    <TextInput
      {...rest}
      label={label && <HelpLabel label={label} help={help} />}
      value={value}
      onChange={e => onChange(e.currentTarget.value)}
      classNames={{ input: mono ? classes.mono : undefined, ...(classNames as object) }}
    />
  );
}
