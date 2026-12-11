import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Group, Input, Modal, Pill, Stack, Text } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import { KIND_LABEL, KIND_TECH, type AsisKind, type KindGuess } from '@/api/types';
import { PathField, TextField } from '@/components';
import { useUiStore } from '@/app/uiStore';
import { useConfigStore } from '../config/configStore';
import { useScanStore } from '../scan/scanStore';
import { toastError } from '@/lib/notify';
import { EMPTY_RECENT, forgetPath, loadRecent, rememberPaths, samePath, tailPath, type RecentKind, type RecentPaths } from './recentPaths';

const folderName = (p: string) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;

/** 헤더 한 줄: "[전공정] order-api (src/main) → new-shop". 누르면 프로젝트 팝업 */
export function projectLabel(asis: string, tobe: string, scanDirs: string, kind: AsisKind | '' = '') {
  if (!asis.trim()) return '프로젝트를 여세요';
  const dirs = scanDirs.trim() ? ` (${scanDirs.trim()})` : '';
  return `${kind ? `[${KIND_LABEL[kind]}] ` : ''}${folderName(asis)}${dirs} → ${tobe.trim() ? folderName(tobe) : 'TO-BE 미지정'}`;
}

/** 종류: 하네스가 AS-IS 파일을 보고 정한다(사람이 고르지 않음). 경로를 바꾸면 다시 판별해 보여 준다.
    여기 판별은 미리보기다 — "열기"(스캔) 때 서버가 다시 판별해 정하므로, 판별을 기다리지 않고 열 수 있다.
    onChange 의 두 번째 값: 판별이 끝났는데 JSP도 Java도 없어 종류를 못 정함(이때만 열기를 막는다) */
function KindField({ asis, value, onChange }: { asis: string; value: AsisKind | ''; onChange: (k: AsisKind | '', unknown: boolean) => void }) {
  const [guess, setGuess] = useState<KindGuess | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const p = asis.trim();
    setGuess(null); setError(''); onChange('', false);
    if (!p) return;
    let live = true;
    const t = setTimeout(() => {
      harnessApi.kind(p).then(g => { if (!live) return; setGuess(g); onChange(g.kind ?? '', !g.kind); })
        .catch(e => { if (live) setError(`${e instanceof Error ? e.message : String(e)} — 열기를 누르면 스캔하면서 다시 판별합니다`); });
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [asis]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!asis.trim()) return null;
  const changed = guess?.saved && guess.detected && guess.saved !== guess.detected;
  return (
    <Input.Wrapper
      label="종류 (자동 판별)"
      description={guess ? `${guess.evidence}${changed ? ` · 예전엔 ${KIND_LABEL[guess.saved!]}으로 열었던 경로입니다. 지난 결과는 ${KIND_LABEL[guess.detected!]} 쪽으로 옮깁니다` : ''}` : undefined}
      error={error || (guess && !guess.kind ? 'JSP도 Java도 없어 전공정·후공정을 알 수 없습니다. AS-IS 경로를 확인하세요' : undefined)}
    >
      <Group gap="xs" mt={4}>
        {value
          ? <Badge size="lg" variant="light" tt="none" color={value === 'pre' ? 'teal' : 'blue'}>{KIND_LABEL[value]} · {KIND_TECH[value]}</Badge>
          : !error && <Text size="sm" c="dimmed">{guess ? '' : '판별하는 중… (기다리지 않고 열어도 됩니다)'}</Text>}
      </Group>
    </Input.Wrapper>
  );
}

/** 경로 칸 아래 "최근": 예전에 열었던 경로를 눌러 바로 고른다. 지금 칸의 경로는 진하게. × 로 목록에서 뺀다 */
function RecentPathChips({ paths, current, onPick, onForget }: {
  paths: string[]; current: string; onPick: (p: string) => void; onForget: (p: string) => void;
}) {
  if (!paths.length) return null;
  return (
    <Group gap={6} mt={-4}>
      <Text size="xs" c="dimmed">최근</Text>
      {paths.map(p => {
        const on = samePath(p, current);
        return (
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
            aria-pressed={on}
            onClick={() => onPick(p)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(p); } }}
            style={{
              cursor: 'pointer', fontFamily: 'var(--mantine-font-family-monospace)',
              ...(on && { background: 'var(--mantine-primary-color-light)', color: 'var(--mantine-primary-color-light-color)', fontWeight: 600 }),
            }}
          >
            {tailPath(p)}
          </Pill>
        );
      })}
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
  const [recent, setRecent] = useState<RecentPaths>(EMPTY_RECENT);

  // 열 때마다 지금 값으로
  useEffect(() => {
    if (opened) { setAsis(cfg.asis); setTobe(cfg.tobe); setScanDirs(cfg.scanDirs); setKind(cfg.kind); loadRecent().then(setRecent, () => {}); }
  }, [opened]); // eslint-disable-line react-hooks/exhaustive-deps

  const forget = (kind: RecentKind) => (p: string) => void forgetPath(kind, p).then(setRecent, toastError);

  const first = !cfg.asis.trim();
  const same = !!asis.trim() && asis.trim() === tobe.trim();
  // TO-BE는 참고용으로 읽기만 — 비워도 된다
  // 종류는 열 때 서버가 정한다 — 판별 중이어도 열 수 있고, JSP도 Java도 없다고 판별됐을 때만 막는다
  const [kindUnknown, setKindUnknown] = useState(false);
  const ready = !!asis.trim() && !same && !kindUnknown;

  const submit = async () => {
    const prev = { asis: cfg.asis, tobe: cfg.tobe };
    // 분석할 폴더는 후공정만 — 전공정으로 열 때는 칸이 없으니 적어 둔 값을 건드리지 않는다(스캔에는 안 씀)
    update({ asis: asis.trim(), ...(kind && { kind }), tobe: tobe.trim(), ...(kind === 'post' && { scanDirs: scanDirs.trim() }) });
    // 스캔이 되면 닫고, 경로가 틀려 안 되면 팝업을 그대로 두어 바로 고치게 한다
    if (await scan([])) {
      // 스캔된 경로만 최근 목록에 (바꾸기 전 경로도 함께 — 이 기능 전부터 쓰던 경로를 잃지 않게)
      await rememberPaths('asis', prev.asis, asis).catch(() => {});
      await rememberPaths('tobe', prev.tobe, tobe).then(setRecent, () => {});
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
        {first && <Text size="sm" c="dimmed">분석할 레거시 소스를 고르세요. 전공정(Vert.x)인지 후공정(JSP)인지는 파일을 보고 알아서 정합니다. 전공정은 레포 하나씩 엽니다. 결과는 종류·프로젝트별로 쌓입니다.</Text>}
        <PathField label="AS-IS 소스 (읽기만 합니다)" help="asis" placeholder="/work/legacy-shop" value={asis} onChange={setAsis} />
        <RecentPathChips paths={recent.asis} current={asis} onPick={setAsis} onForget={forget('asis')} />
        <KindField asis={asis} value={kind} onChange={(k, unknown) => { setKind(k); setKindUnknown(unknown); }} />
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
