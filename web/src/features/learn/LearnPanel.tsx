import { Alert, Badge, Button, Text } from '@mantine/core';
import { HelpTip, ListPanel, ListRow, Toolbar } from '@/components';
import { useConfigStore } from '../config/configStore';
import { useDocStore } from '../doc/docStore';
import { ROUND_COLOR, ROUND_LABEL, roundLine, useLearnStore } from './learnStore';

/** 메인 탭 "학습 결과": 라운드 목록 (최신이 위). 누르면 라운드 팝업 */
export function LearnPanel() {
  const rounds = useLearnStore(s => s.rounds);
  const status = useLearnStore(s => s.status);
  const loading = useLearnStore(s => s.loading);
  const load = useLearnStore(s => s.load);
  const open = useDocStore(s => s.open);
  const asis = useConfigStore(s => s.cfg.asis);
  const pending = rounds.filter(r => r.status === 'pending');

  return (
    <>
      <Toolbar>
        <Text size="sm" fw={600}>파일별 분석 실행 기록</Text>
        <HelpTip help="learnRounds" />
        <Text size="xs" c="dimmed">{asis ? `${status?.dir || '.profiles/<AS-IS 폴더 이름>'}/rounds` : 'AS-IS 경로를 입력하세요'} · {rounds.length}개</Text>
        <Toolbar.Spacer />
        <Button variant="default" size="xs" loading={loading} onClick={() => void load()}>새로고침</Button>
      </Toolbar>
      {pending.length > 0 && (
        <Alert color="violet" mb="sm" p="xs">
          {pending.map(r => r.id.toUpperCase()).join(', ')} 승인 대기 중 — 눌러서 요약·프로필 변경을 보고 승인하거나 버리세요. 승인 전에는 다음 분석도 지금 프로필로 합니다.
        </Alert>
      )}
      {status?.asisMismatch && <Alert color="orange" mb="sm" p="xs">다른 AS-IS 경로로 분석한 기록이 섞여 있습니다.</Alert>}
      <ListPanel empty={!rounds.length && '분석 기록이 없습니다 — 왼쪽 목록에서 파일 몇 개를 고르고 "분석 실행"을 누르세요'}>
        {rounds.map(r => (
          <ListRow
            key={r.id}
            leading={<Badge size="sm" variant="light" color={ROUND_COLOR[r.status]} tt="none" w={72}>{ROUND_LABEL[r.status]}</Badge>}
            meta={`노트 ${r.notes.filter(n => n.ok).length}/${r.files.length}`}
            title={r.files.join('\n')}
            onClick={() => open({ type: 'round', id: r.id })}
          >
            {roundLine(r)} — {r.files.join(', ')}
          </ListRow>
        ))}
      </ListPanel>
    </>
  );
}
