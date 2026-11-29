import { SimpleGrid, Stack } from '@mantine/core';
import { CheckField, NumberField, SelectField, TextAreaField, TextField } from '@/components';
import { useConfigField, useConfigStore } from '../config/configStore';
import { CWD_OPTIONS, PRESET_OPTIONS } from '../config/presets';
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
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
        <SelectField label="실행 위치 (cwd)" help="cwd" options={CWD_OPTIONS} {...useConfigField('cwd')} />
        <NumberField label="동시 실행 수" help="concurrency" min={1} max={8} {...useConfigField('concurrency')} />
        <NumberField label="파일당 제한 시간(분)" help="timeoutMin" min={0} {...useConfigField('timeoutMin')} />
      </SimpleGrid>
      <TextField mono label="이관 단위 파일 (화면 파일 확장자)" help="exts" placeholder=".jsp" {...useConfigField('exts')} />
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <TextField mono label="BE 검증 명령 (선택)" help="verify" placeholder="cd backend && ./gradlew compileJava -q" {...useConfigField('verify')} />
        <TextField mono label="FE 검증 명령 (선택)" help="feVerify" placeholder="cd frontend && npx tsc --noEmit" {...useConfigField('feVerify')} />
      </SimpleGrid>
      {/* 콘솔 추가 환경변수도 Claude Code 가 읽는 값에 들어가므로 저장 후 다시 읽는다 */}
      <ExtraEnvSettings onSaved={() => useClaudeLlmStore.getState().load()} />
    </Stack>
  );
}
