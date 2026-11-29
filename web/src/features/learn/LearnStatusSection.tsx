import { Button, Stack } from '@mantine/core';
import { KeyValueList } from '@/components';
import { SidebarSection } from '../sidebar/SidebarSection';
import { useUiStore } from '@/app/uiStore';
import { useLearnStore, useLearnSync } from './learnStore';

/** 사이드바 "학습 현황": 라운드 수, 학습한 파일 수, 승인 대기 */
export function LearnStatusSection({ no }: { no: number }) {
  useLearnSync();
  const status = useLearnStore(s => s.status);
  const setMainTab = useUiStore(s => s.setMainTab);
  return (
    <SidebarSection value="learn" no={no} title="학습 현황" help="learnStatus" summary={status ? `라운드 ${status.rounds}개` : undefined}>
      <Stack gap="xs">
        <KeyValueList
          labelWidth={72}
          items={[
            ['라운드', status ? `${status.rounds}개` : '–'],
            ['학습한 파일', status ? `${status.learned}개` : '–', '통과한 노트가 있는 JSP'],
            ['승인 대기', status?.pending.length ? status.pending.map(s => s.toUpperCase()).join(', ') : '없음'],
          ]}
        />
        <Button variant="default" fullWidth onClick={() => setMainTab('learn')}>학습 결과 보기</Button>
      </Stack>
    </SidebarSection>
  );
}
