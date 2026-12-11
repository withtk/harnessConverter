import { useEffect, useState } from 'react';
import { Badge, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import type { ProfileFile, ProfileListItem } from '@/api/types';
import { toast, toastError } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';
import { showDoc } from '../doc/docStore';
import { useProfileStore } from './profileStore';

const fmt = (ts: number) => new Date(ts).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))}KB`;
/** 이력 파일 이름 <이름>-profile-<YYYYMMDD-HHMMSS>-<왜>.md 에서 '왜' */
const why = (file: string) => {
  const w = file.replace(/\.md$/, '').match(/-\d{8}-\d{6}-(.+)$/)?.[1] ?? '';
  if (w.startsWith('before-analyze')) return '다시 분석하기 전';
  if (w.startsWith('before-restore')) return '이력 불러오기 전';
  if (/^r\d+/.test(w)) return `${w.toUpperCase()} 승인 전`;
  return w || '이전';
};

/** 이력 한 줄: 보기(팝업) · 지금 프로필로 불러오기 */
function HistoryRow({ f, canRestore, onRestored }: { f: ProfileFile; canRestore: boolean; onRestored: () => void }) {
  const [busy, setBusy] = useState(false);
  const restore = async () => {
    setBusy(true);
    try {
      await harnessApi.restoreProfile(useConfigStore.getState().cfg.asis, f.file);
      toast(`불러왔습니다: ${f.file} (원래 프로필은 이력에 쌓았습니다)`);
      void useProfileStore.getState().load();
      onRestored();
    } catch (e) { toastError(e); }
    setBusy(false);
  };
  return (
    <Group gap="xs" wrap="nowrap" justify="space-between">
      <Text size="xs" ff="monospace" truncate="end" title={f.file}>{f.file}</Text>
      <Group gap={4} wrap="nowrap" style={{ flex: 'none' }}>
        <Text size="xs" c="dimmed">{why(f.file)} · {fmt(f.mtime)} · {kb(f.size)}</Text>
        <Button size="compact-xs" variant="default" onClick={() => showDoc({ root: 'profiles', path: f.path, title: f.file })}>보기</Button>
        {canRestore && <Button size="compact-xs" variant="light" loading={busy} onClick={restore}>이걸로 불러오기</Button>}
      </Group>
    </Group>
  );
}

/** 지금 프로젝트의 쌓인 이력 (프로필 팝업의 탭) */
export function ProfileHistory() {
  const name = useProfileStore(s => s.info?.name);
  const [item, setItem] = useState<ProfileListItem | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!name) return;
    harnessApi.profiles().then(l => setItem(l.find(p => p.name === name) ?? null), toastError);
  }, [name, tick]);
  if (!item?.history.length) return <Text size="sm" c="dimmed">쌓인 이력이 없습니다. 다시 분석하거나 개정안을 승인하면 그 전 프로필이 여기 쌓입니다.</Text>;
  return (
    <Stack gap={6}>
      <Text size="xs" c="dimmed">.profiles/{item.name}/profile-history/ — 최근 것부터. "이걸로 불러오기"는 지금 프로필을 이력에 쌓고 고른 것을 그대로 지금 프로필로 씁니다.</Text>
      {item.history.map(f => <HistoryRow key={f.path} f={f} canRestore onRestored={() => setTick(t => t + 1)} />)}
    </Stack>
  );
}

/** 프로필 목록: .profiles/ 아래 프로젝트(AS-IS 폴더 이름)마다 지금 프로필 + 쌓인 이력. 모든 md 는 팝업 안에서 연다 */
export function ProfileListPage() {
  const [list, setList] = useState<ProfileListItem[] | null>(null);
  const current = useProfileStore(s => s.info?.name);
  useEffect(() => { harnessApi.profiles().then(setList, toastError); }, []);
  if (!list) return <Text size="sm" c="dimmed">불러오는 중…</Text>;
  if (!list.length) return <Text size="sm" c="dimmed">아직 분석한 프로젝트가 없습니다.</Text>;
  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        콘솔 .profiles/&lt;AS-IS 폴더 이름&gt;/ 에 프로젝트마다 쌓입니다. 같은 이름의 폴더를 AS-IS로 열면(경로가 달라도) 그 프로필을 그대로 불러옵니다.
      </Text>
      {list.map(p => (
        <Paper key={p.name} withBorder radius="md" p="sm">
          <Stack gap={6}>
            <Group gap="xs" justify="space-between" wrap="nowrap">
              <Group gap="xs" wrap="nowrap" miw={0}>
                <Text fw={700} ff="monospace">{p.name}</Text>
                {p.name === current && <Badge size="sm" variant="light" tt="none">지금 프로젝트</Badge>}
                {p.profile && <Badge size="sm" variant="light" color={p.profile.ok === false ? 'red' : 'green'} tt="none">{p.profile.ok === false ? '검증 실패' : '프로필 있음'}</Badge>}
                {!p.profile && <Badge size="sm" variant="light" color="gray" tt="none">프로필 없음</Badge>}
              </Group>
              {p.profile && (
                <Group gap={4} wrap="nowrap" style={{ flex: 'none' }}>
                  <Text size="xs" c="dimmed">{fmt(p.profile.mtime)} · {kb(p.profile.size)}</Text>
                  <Button size="compact-xs" onClick={() => showDoc({ root: 'profiles', path: p.profile!.path, title: p.profile!.file })}>프로필 보기</Button>
                </Group>
              )}
            </Group>
            {p.paths.length > 0 && <Text size="xs" c="dimmed" ff="monospace" truncate="end" title={p.paths.join('\n')}>열었던 경로: {p.paths.join(' · ')}</Text>}
            {p.history.length > 0 && (
              <Stack gap={4} pl="sm" style={{ borderLeft: '2px solid var(--mantine-color-default-border)' }}>
                <Text size="xs" fw={600} c="dimmed">이력 {p.history.length}개</Text>
                {p.history.map(f => <HistoryRow key={f.path} f={f} canRestore={false} onRestored={() => {}} />)}
              </Stack>
            )}
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}
