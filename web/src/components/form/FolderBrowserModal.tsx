import { useEffect, useState } from 'react';
import { Button, Group, Modal } from '@mantine/core';
import { IconArrowUp, IconFile, IconFolder } from '@/components/icons';
import { harnessApi } from '@/api/endpoints';
import type { DirListing } from '@/api/types';
import { toastError } from '@/lib/notify';
import { ListPanel, ListRow } from '../list';
import { TextField } from './TextField';

interface Props {
  opened: boolean;
  onClose: () => void;
  onPick: (path: string) => void;
  /** 파일도 보여 주고 파일을 눌러 고를 수 있게 */
  withFiles?: boolean;
}

/** Windows 탐색기 "경로로 복사"는 "C:\work\asis" 처럼 따옴표가 붙는다 */
export const stripQuotes = (p: string) => p.trim().replace(/^"(.*)"$/s, '$1').replace(/^'(.*)'$/s, '$1').trim();

/** 서버 컴퓨터의 폴더(withFiles 면 파일도)를 탐색해 하나를 고른다 */
export function FolderBrowserModal({ opened, onClose, onPick, withFiles = false }: Props) {
  const [input, setInput] = useState('');
  const [listing, setListing] = useState<DirListing | null>(null);

  const go = async (path: string) => {
    try {
      const r = await harnessApi.listDirs(path, withFiles);
      setListing(r);
      setInput(r.path);
    } catch (e) {
      toastError(e);
    }
  };

  useEffect(() => {
    // 열 때마다 이 콘솔 프로젝트 폴더부터 (빈 경로 → 서버가 프로젝트 폴더를 준다)
    if (opened) go('');
  }, [opened]);

  // 서버 OS 의 구분자로 잇는다 (Windows: C:\work\asis)
  const join = (base: string, name: string) => {
    const sep = listing?.sep ?? '/';
    return (base.endsWith(sep) ? base : base + sep) + name;
  };
  const pick = (path: string) => { onPick(stripQuotes(path)); onClose(); };
  const empty = listing && listing.dirs.length === 0 && !listing.files?.length;

  // OS 기본 폴더 선택 창 (Windows 탐색기 대화상자 / macOS Finder). 창은 서버 컴퓨터에 뜬다
  const [picking, setPicking] = useState(false);
  const nativeLabel = listing?.native === 'explorer' ? '탐색기에서 선택' : listing?.native === 'finder' ? 'Finder에서 선택' : null;
  const pickNative = async () => {
    setPicking(true);
    try {
      const r = await harnessApi.pickFolder(input || listing?.path || '');
      if (r.path) pick(r.path);
    } catch (e) {
      toastError(e);
    } finally {
      setPicking(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={withFiles ? '폴더·파일 선택' : '폴더 선택'} size="lg">
      <Group gap="xs" wrap="nowrap" align="flex-end">
        <TextField
          mono
          flex={1}
          value={input}
          onChange={setInput}
          onKeyDown={e => e.key === 'Enter' && go(input)}
        />
        <Button variant="default" onClick={() => go(input)}>이동</Button>
      </Group>

      {listing?.drives && listing.drives.length > 1 && (
        <Group gap={4} mt="xs">
          {listing.drives.map(d => (
            <Button key={d} size="compact-xs" variant={listing.path.toUpperCase().startsWith(d.toUpperCase()) ? 'light' : 'subtle'} onClick={() => go(d)}>
              {d.replace(/\\$/, '')}
            </Button>
          ))}
        </Group>
      )}

      <ListPanel mt="sm" mah="50vh" empty={empty && (withFiles ? '비어 있음' : '하위 폴더 없음')}>
        {listing?.parent && (
          <ListRow leading={<IconArrowUp size={14} />} onClick={() => go(listing.parent!)}>..</ListRow>
        )}
        {listing?.dirs.map(d => (
          <ListRow key={d} leading={<IconFolder size={14} />} onClick={() => go(join(listing.path, d))}>
            {d}
          </ListRow>
        ))}
        {listing?.files?.map(f => (
          <ListRow key={'f:' + f} leading={<IconFile size={14} />} meta="선택" onClick={() => pick(join(listing.path, f))}>
            {f}
          </ListRow>
        ))}
      </ListPanel>

      <Group justify="space-between" mt="md">
        {nativeLabel && !withFiles ? (
          <Button variant="default" loading={picking} onClick={pickNative} title="서버가 도는 컴퓨터에 OS 폴더 선택 창을 띄웁니다">
            {nativeLabel}
          </Button>
        ) : <span />}
        <Button onClick={() => pick(input)} disabled={!input}>이 폴더 선택</Button>
      </Group>
    </Modal>
  );
}
