import { useEffect, useState } from 'react';
import { Button, Stack, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import { TextAreaField, Toolbar } from '@/components';
import { toastError } from '@/lib/notify';

/** 추가 환경변수 — 비밀값이 들어갈 수 있어 브라우저가 아닌 서버(.settings.json)에 저장 */
export function ExtraEnvSettings({ onSaved }: { onSaved?: () => void }) {
  const [value, setValue] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    harnessApi.getSettings().then(s => { setValue(s.extraEnv); setSaved(s.extraEnv); }).catch(toastError);
  }, []);

  const save = async () => {
    try {
      const s = await harnessApi.saveSettings({ extraEnv: value });
      setSaved(s.extraEnv);
      setStatus('저장됨 ' + new Date().toLocaleTimeString());
      onSaved?.();
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Stack gap={6}>
      <TextAreaField
        label="추가 환경변수 (항상 적용, 한 줄에 KEY=VALUE)"
        help="extraEnv"
        rows={3}
        placeholder="# 예: HTTPS_PROXY=http://proxy.local:8080"
        value={value}
        onChange={setValue}
        disabled={saved === null}
      />
      <Toolbar mb={0}>
        <Button size="xs" variant="default" onClick={save} disabled={saved === null || value === saved}>저장</Button>
        <Text size="xs" c="dimmed">{value !== saved && saved !== null ? '저장하지 않은 변경이 있습니다' : status}</Text>
      </Toolbar>
    </Stack>
  );
}
