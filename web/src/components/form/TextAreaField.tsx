import { Textarea, type TextareaProps } from '@mantine/core';
import { HelpLabel } from './HelpLabel';
import type { FieldProps } from './types';
import classes from './form.module.css';

type Props = FieldProps<string> & Omit<TextareaProps, 'value' | 'onChange' | 'label'> & { rows?: number };

/** 코드·프롬프트 입력용 — 항상 고정폭 글꼴, 맞춤법 검사 끔 */
export function TextAreaField({ label, help, value, onChange, rows = 4, ...rest }: Props) {
  return (
    <Textarea
      spellCheck={false}
      resize="vertical"
      {...rest}
      rows={rows}
      label={label && <HelpLabel label={label} help={help} />}
      value={value}
      onChange={e => onChange(e.currentTarget.value)}
      classNames={{ input: classes.mono }}
    />
  );
}
