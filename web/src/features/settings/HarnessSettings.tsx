import { SimpleGrid, Stack } from '@mantine/core';
import { CheckField, NumberField, SelectField, TextAreaField, TextField } from '@/components';
import { useConfigField, useConfigStore } from '../config/configStore';
import { PRESET_OPTIONS } from '../config/presets';
import { useClaudeLlmStore } from '../llm/llmStore';
import { ExtraEnvSettings } from './ExtraEnvSettings';

export function HarnessSettings() {
  const preset = useConfigStore(s => s.cfg.preset);
  const command = useConfigStore(s => s.cfg.command);
  const applyPreset = useConfigStore(s => s.applyPreset);
  const editCommand = useConfigStore(s => s.editCommand);

  return (
    <Stack gap="sm">
      <SelectField label="하네스 프리셋" help="preset" options={PRESET_OPTIONS} value={preset} onChange={applyPreset} />
      <TextAreaField label="실행 명령 템플릿" help="command" rows={4} value={command} onChange={editCommand} />
      <CheckField label="프롬프트를 stdin으로 전달" help="stdin" {...useConfigField('stdin')} />
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <NumberField label="동시 실행 수" help="concurrency" min={1} max={8} {...useConfigField('concurrency')} />
        <NumberField label="파일당 제한 시간(분)" help="timeoutMin" min={0} {...useConfigField('timeoutMin')} />
      </SimpleGrid>
      <TextField mono label="대상 파일 확장자" help="exts" placeholder="후공정만 · 비우면 .jsp (전공정은 늘 .java)" {...useConfigField('exts')} />
      {/* 콘솔 추가 환경변수도 Claude Code 가 읽는 값에 들어가므로 저장 후 다시 읽는다 */}
      <ExtraEnvSettings onSaved={() => useClaudeLlmStore.getState().load()} />
    </Stack>
  );
}
