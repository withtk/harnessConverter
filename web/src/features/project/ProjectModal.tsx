import { useEffect, useState } from 'react';
import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { PathField, TextField } from '@/components';
import { useUiStore } from '@/app/uiStore';
import { useConfigStore } from '../config/configStore';
import { useScanStore } from '../scan/scanStore';

const folderName = (p: string) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;

/** 헤더 한 줄: "legacy (apx3) → new-shop". 누르면 프로젝트 팝업 */
export function projectLabel(asis: string, tobe: string, scanDirs: string) {
  if (!asis.trim()) return '프로젝트를 여세요';
  const dirs = scanDirs.trim() ? ` (${scanDirs.trim()})` : '';
  return `${folderName(asis)}${dirs} → ${tobe.trim() ? folderName(tobe) : 'TO-BE 미지정'}`;
}

/**
 * 프로젝트 열기: AS-IS(읽기만) · 대상 폴더 · TO-BE(결과를 쓰는 곳)
 * 처음 열 때(경로가 비어 있으면) 저절로 뜨고, 그 뒤엔 헤더의 프로젝트 이름을 눌러 바꾼다. "열기"를 누르면 바로 스캔한다
 */
export function ProjectModal() {
  const opened = useUiStore(s => s.projectOpen);
  const close = useUiStore(s => s.closeProject);
  const cfg = useConfigStore(s => s.cfg);
  const update = useConfigStore(s => s.update);
  const scan = useScanStore(s => s.scan);
  const scanning = useScanStore(s => s.scanning);
  const scanError = useScanStore(s => s.error);
  const [asis, setAsis] = useState(cfg.asis);
  const [tobe, setTobe] = useState(cfg.tobe);
  const [scanDirs, setScanDirs] = useState(cfg.scanDirs);

  // 열 때마다 지금 값으로
  useEffect(() => {
    if (opened) { setAsis(cfg.asis); setTobe(cfg.tobe); setScanDirs(cfg.scanDirs); }
  }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps

  const first = !cfg.asis.trim() || !cfg.tobe.trim();
  const same = !!asis.trim() && asis.trim() === tobe.trim();
  const ready = !!asis.trim() && !!tobe.trim() && !same;

  const submit = async () => {
    update({ asis: asis.trim(), tobe: tobe.trim(), scanDirs: scanDirs.trim() });
    // 스캔이 되면 닫고, 경로가 틀려 안 되면 팝업을 그대로 두어 바로 고치게 한다
    if (await scan([])) close();
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      title={<Text fw={700}>{first ? '프로젝트 열기' : '프로젝트 바꾸기'}</Text>}
      size={620}
      closeOnClickOutside={!first}
    >
      <Stack gap="sm">
        {first && <Text size="sm" c="dimmed">분석할 레거시 소스와 결과를 쓸 폴더를 고르세요. 한 번 고르면 이 브라우저에 저장됩니다.</Text>}
        <PathField label="AS-IS 소스 (읽기만 합니다)" help="asis" placeholder="/work/legacy-shop" value={asis} onChange={setAsis} />
        <TextField mono label="그중 분석할 폴더 (선택)" help="scanDirs" placeholder="apx3 — 비우면 AS-IS 전체" value={scanDirs} onChange={setScanDirs} />
        <PathField label="TO-BE (분석 노트·코드를 쓰는 곳)" help="tobe" placeholder="/work/new-shop" value={tobe} onChange={setTobe} />
        {same && <Alert color="red" p="xs">TO-BE는 AS-IS와 다른 폴더여야 합니다.</Alert>}
        {scanError && !scanning && <Alert color="red" p="xs">스캔하지 못했습니다: {scanError}</Alert>}
        <Group justify="flex-end" mt="xs">
          {!first && <Button variant="default" onClick={close}>취소</Button>}
          <Button loading={scanning} disabled={!ready} onClick={() => void submit()} data-autofocus>열기</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
