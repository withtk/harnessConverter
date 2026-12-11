import { useEffect, useState } from 'react';
import { Button, ScrollArea, Stack, Text, UnstyledButton } from '@mantine/core';
import { harnessApi } from '@/api/endpoints';
import { KIND_LABEL, type ProfileListItem, type ProfileValidation } from '@/api/types';
import { toast, toastError } from '@/lib/notify';
import { DocView } from '../doc/DocView';
import { useConfigStore } from '../config/configStore';
import { useProfileStore } from './profileStore';
import classes from './profile.module.css';

/** 검증 결과 (프로필·개정안 공통). 학습 라운드 팝업의 검증 탭도 이것을 쓴다 */
export function ValidationView({ v, what = '프로필', rule }: { v: ProfileValidation | null | undefined; what?: string; rule?: string }) {
  if (!v) return <Text size="sm" c="dimmed">{what} 검증 결과가 없습니다.</Text>;
  return (
    <Stack gap={4}>
      <Text size="sm" c={v.ok ? 'green' : 'red'} fw={600}>{what}: {v.ok ? '✔ 통과' : '✗ 실패'} — {v.chars.toLocaleString()}자{v.tokens ? ` (약 ${v.tokens.toLocaleString()}토큰)` : ''} · 근거 경로 {v.found}/{v.cited}개 확인</Text>
      {v.errors.map(e => <Text key={e} size="sm" c="red">✗ {e}</Text>)}
      {v.warnings.map(w => <Text key={w} size="sm" c="orange">⚠ {w}</Text>)}
      {rule && <Text size="xs" c="dimmed">검사 항목: {rule}</Text>}
    </Stack>
  );
}

export const PROFILE_RULE = '섹션 1~7 제목, 백틱으로 감싼 파일 경로 중 AS-IS에 실제로 있는 것이 3개 이상 (길이 제한 없음)';

const fmt = (ts: number) => new Date(ts).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
/** 이력 파일 이름 <이름>-profile-<YYYYMMDD-HHMMSS>-<왜>.md → 짧은 이름표 */
const why = (file: string) => {
  const w = file.replace(/\.md$/, '').match(/-\d{8}-\d{6}-(.+)$/)?.[1] ?? '';
  if (w.startsWith('before-analyze')) return '재분석 전';
  if (w.startsWith('before-restore')) return '불러오기 전';
  if (/^r\d+/.test(w)) return `${w.split('-')[0].toUpperCase()} 승인 전`;
  return '이전';
};

/** 지금 보는 것: null = 이 프로젝트의 지금 프로필, 아니면 .profiles/ 기준 경로 */
type Sel = { path: string; label: string; restore?: string } | null;

/** 오른쪽 플로팅 목록: 이 프로젝트(지금 · 이력) / 다른 프로젝트 */
function SidePanel({ name, list, sel, onSelect }: { name: string; list: ProfileListItem[] | null; sel: Sel; onSelect: (s: Sel) => void }) {
  const mine = list?.find(p => p.name === name);
  const others = (list ?? []).filter(p => p.name !== name && p.profile);
  const Item = ({ active, title, sub, onClick }: { active: boolean; title: string; sub: string; onClick: () => void }) => (
    <UnstyledButton className={classes.item} data-active={active || undefined} onClick={onClick}>
      <Text size="sm" fw={active ? 600 : 500} truncate="end">{title}</Text>
      <Text size="xs" c="dimmed">{sub}</Text>
    </UnstyledButton>
  );
  return (
    <div className={classes.side}>
      <ScrollArea.Autosize mah="calc(80vh - 120px)" type="auto">
        <Stack gap={4} p={8}>
          <Text size="xs" fw={700} c="dimmed" px={6}>{name}</Text>
          <Item active={!sel} title="지금 프로필" sub={mine?.profile ? fmt(mine.profile.mtime) : '없음'} onClick={() => onSelect(null)} />
          {mine?.history.map(h => (
            <Item key={h.path} active={sel?.path === h.path} title={why(h.file)} sub={fmt(h.mtime)}
              onClick={() => onSelect({ path: h.path, label: `${why(h.file)} · ${fmt(h.mtime)}`, restore: h.file })} />
          ))}
          {others.length > 0 && <Text size="xs" fw={700} c="dimmed" px={6} mt={8}>다른 {KIND_LABEL[others[0].kind]} 프로젝트</Text>}
          {others.map(p => (
            <Item key={p.name} active={sel?.path === p.profile!.path} title={p.name} sub={fmt(p.profile!.mtime)}
              onClick={() => onSelect({ path: p.profile!.path, label: p.name })} />
          ))}
        </Stack>
      </ScrollArea.Autosize>
    </div>
  );
}

/** 문서 팝업 안의 프로필 화면: 왼쪽 문서, 오른쪽 플로팅 목록(지금 · 이력 · 다른 프로젝트) */
export function ProfilePage() {
  const info = useProfileStore(s => s.info);
  const load = useProfileStore(s => s.load);
  const [list, setList] = useState<ProfileListItem[] | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [busy, setBusy] = useState(false);
  // 같은 종류의 프로젝트만 (전공정·후공정은 섞지 않는다)
  const reloadList = () => harnessApi.profiles(info?.kind).then(setList, toastError);
  useEffect(() => { void reloadList(); }, [info?.updatedAt, info?.kind]);

  if (!info) return <Text size="sm" c="dimmed">불러오는 중…</Text>;

  const restore = async (file: string) => {
    setBusy(true);
    try {
      await harnessApi.restoreProfile(useConfigStore.getState().cfg.asis, file);
      toast('지금 프로필로 불러왔습니다');
      setSel(null);
      await load();
    } catch (e) { toastError(e); }
    setBusy(false);
  };

  return (
    <div className={classes.layout}>
      <div className={classes.main}>
        {sel ? (
          <DocView
            key={sel.path}
            docRef={{ root: 'profiles', path: sel.path }}
            height="60vh"
            footer={sel.restore && <Button color="violet" loading={busy} onClick={() => void restore(sel.restore!)}>이걸로 불러오기</Button>}
          />
        ) : (
          <DocView
            docRef={{ root: 'profile', path: info.file }}
            height="60vh"
            emptyText="프로필 없음"
            onSaved={() => void load()}
            reloadKey={info.updatedAt}
            extraTabs={[
              { value: 'check', label: '검증', node: info.validation ? <ValidationView v={info.validation} /> : <Text size="sm" c="dimmed">검증 결과 없음</Text> },
              { value: 'fingerprint', label: '지문', node: <DocView bare docRef={{ root: 'profile', path: info.fpFile }} height="56vh" emptyText="지문 없음" /> },
            ]}
          />
        )}
      </div>
      <SidePanel name={info.name} list={list} sel={sel} onSelect={setSel} />
    </div>
  );
}
