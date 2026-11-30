import { useState } from 'react';
import { Button, Group } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { FolderBrowserModal, stripQuotes } from './FolderBrowserModal';
import { TextField } from './TextField';
import type { FieldProps } from './types';

type Props = FieldProps<string> & {
  placeholder?: string;
  /** 찾기 창에서 파일도 고를 수 있게 */
  withFiles?: boolean;
  /** 포커스가 없어도 전체 경로를 보여 줌 (실행 파일 경로처럼 위치가 중요한 값) */
  fullPath?: boolean;
};

/** 긴 경로는 마지막 폴더 이름만: /Users/…/test-source/asis → /asis */
const shortPath = (p: string) => {
  const name = p.replace(/[\\/]+$/, '').split(/[\\/]/).pop();
  return name ? `/${name}` : p;
};

/** 경로 입력 + [찾기] 폴더 탐색. 평소엔 폴더 이름만 보이고, 누르면 전체 경로로 고칠 수 있다 */
export function PathField({ value, onChange, withFiles, fullPath, ...rest }: Props) {
  const [opened, { open, close }] = useDisclosure(false);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <Group gap="xs" wrap="nowrap" align="flex-end">
        <TextField
          mono
          flex={1}
          value={editing || !value || fullPath ? value : shortPath(value)}
          onChange={onChange}
          onFocus={() => setEditing(true)}
          onBlur={() => {
            setEditing(false);
            // 탐색기에서 복사한 "C:\…" 의 따옴표는 입력을 마칠 때 떼어 낸다
            if (value && stripQuotes(value) !== value) onChange(stripQuotes(value));
          }}
          title={value || undefined}
          {...rest}
        />
        <Button variant="default" onClick={open}>찾기</Button>
      </Group>
      <FolderBrowserModal opened={opened} onClose={close} onPick={onChange} withFiles={withFiles} />
    </>
  );
}
