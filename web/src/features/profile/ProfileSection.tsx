import { Button, Group, Stack } from '@mantine/core';
import { IconFileSearch, IconScan } from '@/components/icons';
import { CheckField, KeyValueList } from '@/components';
import { SidebarSection } from '../sidebar/SidebarSection';
import { useConfigField, useConfigStore } from '../config/configStore';
import { useJobRunning } from '../job/jobStore';
import { profileSummary, useProfileStore, useProfileSync } from './profileStore';

/** 사이드바 "AS-IS 분석": 프레임워크 프로필 만들기·상태·보기 */
export function ProfileSection() {
  useProfileSync();
  const info = useProfileStore(s => s.info);
  const starting = useProfileStore(s => s.starting);
  const analyze = useProfileStore(s => s.analyze);
  const openView = useProfileStore(s => s.openView);
  const asis = useConfigStore(s => s.cfg.asis);
  const running = useJobRunning();
  const sum = profileSummary(info, asis);
  const mark = sum.ok === null ? '' : sum.ok ? '✔ ' : '⚠ ';

  return (
    <SidebarSection value="profile" no={2} title="AS-IS 분석" help="analyze" summary={mark + sum.state}>
      <Stack gap="xs">
        <KeyValueList
          wrap
          items={[
            ['프로필', sum.state],
            ['검증', mark + sum.check, sum.hint],
          ]}
        />
        <Group grow gap="xs">
          <Button leftSection={<IconScan size={16} />} loading={starting} disabled={running} onClick={analyze}>
            {info?.exists ? '다시 분석' : 'AS-IS 분석'}
          </Button>
          <Button
            variant="default"
            leftSection={<IconFileSearch size={16} />}
            disabled={!info?.exists && !info?.fingerprint}
            onClick={openView}
          >
            프로필 보기
          </Button>
        </Group>
        <CheckField label="이관 실행마다 프로필 포함" help="useProfile" {...useConfigField('useProfile')} />
      </Stack>
    </SidebarSection>
  );
}
