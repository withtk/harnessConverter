import { useEffect, useState } from 'react';
import { Anchor, Button, Code, Group, Stack, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import type { ClaudePathInfo } from '@/api/types';
import { PathField, Toolbar } from '@/components';
import { toastError } from '@/lib/notify';

/**
 * claude 실행 파일 경로 — 비우면 PATH 의 claude.
 * fnm·nvm 처럼 셸마다 PATH 가 달라 서버가 claude 를 못 찾을 때 직접 지정한다. 서버(.settings.json)에 저장
 */
export function ClaudePathSettings({ info, onSaved }: { info: ClaudePathInfo; onSaved: () => void }) {
  const [value, setValue] = useState(info.configured);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { setValue(info.configured); }, [info.configured]);

  const save = async (next: string) => {
    setSaving(true);
    try {
      const s = await harnessApi.saveSettings({ claudePath: next });
      setValue(s.claudePath); // 폴더를 적었으면 서버가 찾은 실행 파일 경로로 바뀐다
      setStatus(s.claudePath ? '저장됨' : 'PATH 의 claude 사용');
      onSaved();
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  const others = info.candidates.filter(c => c !== info.used);

  return (
    <Stack gap={6}>
      <PathField
        label="claude 실행 파일 경로 (비우면 PATH 의 claude)"
        help="claudePath"
        withFiles
        fullPath
        placeholder="예: C:\Users\me\AppData\Roaming\fnm\node-versions\v22.12.0\installation\claude.cmd"
        value={value}
        onChange={setValue}
      />
      <Toolbar mb={0}>
        <Button size="xs" variant="default" loading={saving} onClick={() => save(value)} disabled={value === info.configured}>저장</Button>
        {info.configured && <Button size="xs" variant="subtle" onClick={() => save('')}>지우기 (PATH 사용)</Button>}
        <Text size="xs" c="dimmed">{value !== info.configured ? '저장하지 않은 변경이 있습니다' : status}</Text>
      </Toolbar>
      <Text size="xs" c={info.used ? 'dimmed' : 'red'}>
        지금 실행되는 claude: <Code fz={11}>{info.used ?? '찾지 못함 — 아래 후보를 고르거나 경로를 지정하세요'}</Code>
      </Text>
      {others.length > 0 && (
        <Stack gap={2}>
          <Text size="xs" c="dimmed">찾은 다른 claude (PATH·네이티브 설치·npm 전역·fnm·nvm) — 누르면 입력됩니다</Text>
          {others.map(c => (
            <Group key={c} gap={6} wrap="nowrap">
              <Anchor component="button" type="button" size="xs" ff="monospace" ta="left" onClick={() => setValue(c)}>{c}</Anchor>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
