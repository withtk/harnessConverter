import { SimpleGrid, Stack } from '@mantine/core';
import { CheckField, NumberField, TextAreaField } from '@/components';
import { useConfigField, useConfigStore } from '../config/configStore';
import { useClaudeLlmStore } from '../llm/llmStore';
import { ExtraEnvSettings } from './ExtraEnvSettings';

/** 설정 › 고급 › 실행 명령: 실행 방식(프리셋)·동시 실행 수는 설정 위쪽에 있다 */
export function HarnessSettings() {
  const command = useConfigStore(s => s.cfg.command);
  const editCommand = useConfigStore(s => s.editCommand);

  return (
    <Stack gap="sm">
      <TextAreaField label="실행 명령 템플릿" help="command" rows={4} value={command} onChange={editCommand} />
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <CheckField label="프롬프트를 stdin으로 전달" help="stdin" {...useConfigField('stdin')} />
        <NumberField label="파일당 제한 시간(분)" help="timeoutMin" min={0} {...useConfigField('timeoutMin')} />
      </SimpleGrid>
      {/* 콘솔 추가 환경변수도 Claude Code 가 읽는 값에 들어가므로 저장 후 다시 읽는다 */}
      <ExtraEnvSettings onSaved={() => useClaudeLlmStore.getState().load()} />
    </Stack>
  );
}
