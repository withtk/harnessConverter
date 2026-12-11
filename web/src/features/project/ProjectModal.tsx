import { useEffect, useState } from 'react';
import { Alert, Button, Group, Input, Modal, Pill, SegmentedControl, Stack, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import { KIND_LABEL, KIND_TECH, type AsisKind, type KindGuess } from '@/api/types';
import { PathField, TextField } from '@/components';
import { useUiStore } from '@/app/uiStore';
import { useConfigStore } from '../config/configStore';
import { useScanStore } from '../scan/scanStore';
import { forgetPath, loadRecent, rememberPaths, samePath, tailPath, type RecentKind } from './recentPaths';

const folderName = (p: string) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;

/** 헤더 한 줄: "[전공정] order-api (src/main) → new-shop". 누르면 프로젝트 팝업 */
export function projectLabel(asis: string, tobe: string, scanDirs: string, kind: AsisKind | '' = '') {
  if (!asis.trim()) return '프로젝트를 여세요';
  const dirs = scanDirs.trim() ? ` (${scanDirs.trim()})` : '';
  return `${kind ? `[${KIND_LABEL[kind]}] ` : ''}${folderName(asis)}${dirs} → ${tobe.trim() ? folderName(tobe) : 'TO-BE 미지정'}`;
}

/** 종류 고르기: 경로를 바꾸면 기록된 종류(또는 파일로 추정한 것)를 채운다. 사람이 바꿀 수 있다 */
function KindField({ asis, value, onChange }: { asis: string; value: AsisKind | ''; onChange: (k: AsisKind | '') => void }) {
  const [guess, setGuess] = useState<KindGuess | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const p = asis.trim();
    setGuess(null); setError('');
    if (!p) return;
    let live = true;
    const t = setTimeout(() => {
      harnessApi.kind(p).then(g => { if (!live) return; setGuess(g); onChange(g.kind ?? ''); })
        .catch(e => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [asis]); // eslint-disable-line react-hooks/exhaustive-deps
  const note = error ? '' : !guess ? (asis.trim() ? '확인하는 중…' : '')
    : guess.saved ? `예전에 ${KIND_LABEL[guess.kind!]}으로 연 프로젝트입니다 · ${guess.evidence}`
    : guess.detected ? `파일로 보아 ${KIND_LABEL[guess.detected]}입니다 · ${guess.evidence}`
    : `종류를 알 수 없습니다. 직접 고르세요 · ${guess.evidence}`;
  return (
    <Input.Wrapper label="종류" description={note || undefined} error={!value && guess && !error ? '전공정·후공정 중 하나를 고르세요' : undefined}>
      <SegmentedControl
        mt={4}
        fullWidth
        value={value}
        onChange={v => onChange(v as AsisKind)}
        data={(['pre', 'post'] as const).map(k => ({ value: k, label: `${KIND_LABEL[k]} · ${KIND_TECH[k]}` }))}
      />
    </Input.Wrapper>
  );
}

/** 경로 칸 아래 "최근": 예전에 열었던 경로를 눌러 바로 고른다. × 로 목록에서 뺀다 */
function RecentPathChips({ paths, current, onPick, onForget }: {
  paths: string[]; current: string; onPick: (p: string) => void; onForget: (p: string) => void;
}) {
  const shown = paths.filter(p => !samePath(p, current));
  if (!shown.length) return null;
  return (
    <Group gap={6} mt={-4}>
      <Text size="xs" c="dimmed">최근</Text>
      {shown.map(p => (
        <Pill
          key={p}
          size="md"
          withRemoveButton
          onRemove={() => onForget(p)}
          removeButtonProps={{ 'aria-label': `최근 목록에서 빼기: ${p}` }}
          title={p}
          role="button"
          tabIndex={0}
          aria-label={`이 경로로: ${p}`}
          onClick={() => onPick(p)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(p); } }}
          style={{ cursor: 'pointer', fontFamily: 'var(--mantine-font-family-monospace)' }}
        >
          {tailPath(p)}
        </Pill>
      ))}
    </Group>
  );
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
  const [kind, setKind] = useState<AsisKind | ''>(cfg.kind);
  const [recent, setRecent] = useState(loadRecent);

  // 열 때마다 지금 값으로
  useEffect(() => {
    if (opened) { setAsis(cfg.asis); setTobe(cfg.tobe); setScanDirs(cfg.scanDirs); setKind(cfg.kind); setRecent(loadRecent()); }
  }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps

  const forget = (kind: RecentKind) => (p: string) => setRecent(forgetPath(kind, p));

  const first = !cfg.asis.trim();
  const same = !!asis.trim() && asis.trim() === tobe.trim();
  // TO-BE는 참고용으로 읽기만 — 비워도 된다
  const ready = !!asis.trim() && !same && !!kind;

  const submit = async () => {
    const prev = { asis: cfg.asis, tobe: cfg.tobe };
    // 분석할 폴더는 후공정만 — 전공정으로 열 때는 칸이 없으니 적어 둔 값을 건드리지 않는다(스캔에는 안 씀)
    update({ asis: asis.trim(), kind, tobe: tobe.trim(), ...(kind === 'post' && { scanDirs: scanDirs.trim() }) });
    // 스캔이 되면 닫고, 경로가 틀려 안 되면 팝업을 그대로 두어 바로 고치게 한다
    if (await scan([])) {
      // 스캔된 경로만 최근 목록에 (바꾸기 전 경로도 함께 — 이 기능 전부터 쓰던 경로를 잃지 않게)
      rememberPaths('asis', prev.asis, asis);
      setRecent(rememberPaths('tobe', prev.tobe, tobe));
      close();
    }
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
        {first && <Text size="sm" c="dimmed">분석할 레거시 소스를 고르세요. 전공정(Vert.x)은 레포 하나씩, 후공정(JSP)은 레포 하나를 엽니다. 결과는 종류·프로젝트별로 쌓입니다.</Text>}
        <PathField label="AS-IS 소스 (읽기만 합니다)" help="asis" placeholder="/work/legacy-shop" value={asis} onChange={setAsis} />
        <RecentPathChips paths={recent.asis} current={asis} onPick={setAsis} onForget={forget('asis')} />
        <KindField asis={asis} value={kind} onChange={setKind} />
        {kind === 'post' && (
          <TextField mono label="그중 분석할 폴더 (선택)" help="scanDirs" placeholder="비우면 AS-IS 전체 (예: apx3)" value={scanDirs} onChange={setScanDirs} />
        )}
        <PathField label="TO-BE (참고용, 읽기만 — 비워도 됨)" help="tobe" placeholder="/work/new-shop" value={tobe} onChange={setTobe} />
        <RecentPathChips paths={recent.tobe} current={tobe} onPick={setTobe} onForget={forget('tobe')} />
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
