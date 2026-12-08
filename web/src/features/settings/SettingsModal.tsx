import { useEffect } from 'react';
import { Modal, Tabs } from '@mantine/core';
import { useUiStore, type SettingsTab } from '@/app/uiStore';
import { ClaudeLlmPanel } from '../llm/ClaudeLlmPanel';
import { useClaudeLlmStore } from '../llm/llmStore';
import { ContextSettings } from './ContextSettings';
import { HarnessSettings } from './HarnessSettings';
import { PromptSettings } from './PromptSettings';

const TABS: { value: SettingsTab; label: string; Panel: () => React.ReactNode }[] = [
  { value: 'llm', label: 'LLM (Claude Code)', Panel: ClaudeLlmPanel },
  { value: 'context', label: '컨텍스트·규칙', Panel: ContextSettings },
  { value: 'harness', label: '하네스 실행', Panel: HarnessSettings },
  { value: 'prompt', label: '프롬프트 템플릿', Panel: PromptSettings },
];

export function SettingsModal() {
  const { settingsOpened, settingsTab, closeSettings, setSettingsTab } = useUiStore();
  const loadLlm = useClaudeLlmStore(s => s.load);

  // 열 때마다 Claude Code 설정을 다시 읽는다 (밖에서 settings.json 을 고쳤을 수 있음)
  useEffect(() => {
    if (settingsOpened) loadLlm();
  }, [settingsOpened, loadLlm]);

  return (
    <Modal opened={settingsOpened} onClose={closeSettings} title="설정" size={860}>
      <Tabs value={settingsTab} onChange={t => t && setSettingsTab(t as SettingsTab)}>
        <Tabs.List mb="md">
          {TABS.map(t => <Tabs.Tab key={t.value} value={t.value}>{t.label}</Tabs.Tab>)}
        </Tabs.List>
        {TABS.map(({ value, Panel }) => (
          <Tabs.Panel key={value} value={value}><Panel /></Tabs.Panel>
        ))}
      </Tabs>
    </Modal>
  );
}
