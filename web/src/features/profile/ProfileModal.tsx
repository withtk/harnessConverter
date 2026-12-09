import { Stack, Text } from '@mantine/core';
import { DocView } from '../doc/DocView';
import { useConfigStore } from '../config/configStore';
import { useProfileStore } from './profileStore';
import type { ProfileValidation } from '@/api/types';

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

function Validation() {
  const info = useProfileStore(s => s.info);
  if (!info?.exists) return <Text size="sm" c="dimmed">프로필이 없습니다. 위 분석 도구 줄에서 "전체 구조 분석"을 실행하세요.</Text>;
  if (!info.validation) return <Text size="sm" c="dimmed">AS-IS 경로를 몰라 검증하지 못했습니다.</Text>;
  return (
    <Stack gap={4}>
      {info.asisMatches === false && <Text size="sm" c="orange">⚠ 지금 AS-IS({useConfigStore.getState().cfg.asis})와 다른 경로로 분석한 프로필입니다: {info.meta?.asis}</Text>}
      <ValidationView v={info.validation} rule={`${PROFILE_RULE}. 편집·저장하거나 다시 읽으면 다시 검사합니다.`} />
    </Stack>
  );
}

/** 문서 팝업 안의 프로필 화면: 보기 | 원문 | 편집 | 검증 | 지문 */
export function ProfilePage() {
  const info = useProfileStore(s => s.info);
  const load = useProfileStore(s => s.load);
  return (
    <Stack gap="xs">
      <Text size="xs" c="dimmed">
        AS-IS별로 콘솔에 저장되어 TO-BE를 바꿔도 그대로 씁니다. 직접 고쳐도 됩니다(다음 실행부터 반영). JSP 분석 결과(분석 기록)를 승인하면 개정안으로 바뀌고 이전 것은 profile-history/ 에 남습니다.
      </Text>
      <DocView
        docRef={{ root: 'profile', path: 'asis-profile.md' }}
        emptyText='(프로필 없음 — 위 분석 도구 줄에서 "전체 구조 분석"을 실행하세요)'
        onSaved={() => void load()}
        reloadKey={info?.updatedAt}
        extraTabs={[
          { value: 'check', label: '검증', node: <Validation /> },
          { value: 'fingerprint', label: '지문 (자동 추출)', node: <DocView bare docRef={{ root: 'profile', path: 'fingerprint.md' }} height="50vh" emptyText="(지문 없음 — 분석을 실행하면 만들어집니다)" /> },
        ]}
      />
    </Stack>
  );
}
