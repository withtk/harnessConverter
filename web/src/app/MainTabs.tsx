import { Tabs } from '@mantine/core';
import { FilesPanel } from '@/features/scan/FilesPanel';
import { RunPanel } from '@/features/job';
import { OutputPanel } from '@/features/output/OutputPanel';
import { LearnPanel } from '@/features/learn/LearnPanel';
import { ArchivePanel } from '@/features/archive/ArchivePanel';
import { MODE_TABS, useUiStore, type MainTab } from './uiStore';

const LABEL: Record<MainTab, string> = { files: '대상 파일', run: '실행', out: '결과 파일', learn: '학습 결과', archive: '아카이브' };

export function MainTabs() {
  const tab = useUiStore(s => s.mainTab);
  const mode = useUiStore(s => s.mode);
  const setTab = useUiStore(s => s.setMainTab);
  const tabs = MODE_TABS[mode];
  return (
    // keepMounted(기본값): 탭을 오가도 입력·스크롤 상태 유지
    <Tabs value={tab} onChange={t => t && setTab(t as MainTab)} color={mode === 'learn' ? 'violet' : undefined}>
      <Tabs.List mb="md">
        {tabs.map(t => <Tabs.Tab key={t} value={t}>{LABEL[t]}</Tabs.Tab>)}
      </Tabs.List>
      <Tabs.Panel value="files"><FilesPanel /></Tabs.Panel>
      <Tabs.Panel value="run"><RunPanel /></Tabs.Panel>
      {mode === 'code' && <Tabs.Panel value="out"><OutputPanel active={tab === 'out'} /></Tabs.Panel>}
      {mode === 'learn' && <Tabs.Panel value="learn"><LearnPanel /></Tabs.Panel>}
      <Tabs.Panel value="archive"><ArchivePanel active={tab === 'archive'} /></Tabs.Panel>
    </Tabs>
  );
}
