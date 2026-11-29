import { Button, Code, Group, Stack, Text } from '@mantine/core';
import { TextAreaField } from '@/components';
import { toast } from '@/lib/notify';
import { useConfigField, useConfigStore } from '../config/configStore';
import { ANALYZE_PLACEHOLDERS, FE_PLACEHOLDERS, LEARN_PLACEHOLDERS, PLACEHOLDERS } from '../config/presets';

export function PromptSettings() {
  const resetHarness = useConfigStore(s => s.resetHarness);
  return (
    <Stack gap="sm">
      <TextAreaField label="코드 작성 프롬프트 — 1. BE (backend + BE 인계 문서)" help="prompt" rows={20} {...useConfigField('bePrompt')} />
      <TextAreaField label="코드 작성 프롬프트 — 2. FE (인계 문서·확인된 backend → frontend)" help="fePrompt" rows={16} {...useConfigField('fePrompt')} />
      <Text size="xs" c="dimmed" component="div">
        <Group gap={4}>
          치환자: {PLACEHOLDERS.map(p => <Code key={p}>{`{{${p}}}`}</Code>)}, FE 전용 {FE_PLACEHOLDERS.map(p => <Code key={p}>{`{{${p}}}`}</Code>)}. 실행 명령에는 <Code>{'{{prompt}}'}</Code>도 쓸 수 있습니다.
        </Group>
      </Text>
      <TextAreaField label="AS-IS 분석 프롬프트 (프로필 작성 지시)" help="analyzePrompt" rows={14} {...useConfigField('analyzePrompt')} />
      <Text size="xs" c="dimmed" component="div">
        <Group gap={4}>
          치환자: {ANALYZE_PLACEHOLDERS.map(p => <Code key={p}>{`{{${p}}}`}</Code>)}. 실행 명령은 하네스 실행 탭의 명령을 그대로 씁니다.
        </Group>
      </Text>
      <TextAreaField label="학습 프롬프트 — 파일별 (학습 노트 작성 지시)" help="learnFilePrompt" rows={14} {...useConfigField('learnFilePrompt')} />
      <TextAreaField label="학습 프롬프트 — 종합 (프로필 개정안 + 라운드 요약 지시)" help="learnMergePrompt" rows={14} {...useConfigField('learnMergePrompt')} />
      <Text size="xs" c="dimmed" component="div">
        <Group gap={4}>
          치환자: {LEARN_PLACEHOLDERS.map(p => <Code key={p}>{`{{${p}}}`}</Code>)}. 파일별은 <Code>{'{{notePath}}'}</Code>, 종합은 <Code>{'{{notes}}'}</Code> 등을 씁니다. 모르는 치환자는 빈 문자열이 되고 실행 로그에 경고가 남습니다.
        </Group>
      </Text>
      <Group>
        <Button
          variant="default"
          onClick={() => { resetHarness(); toast('하네스·프롬프트를 기본값으로 되돌렸습니다'); }}
        >
          하네스·프롬프트 기본값으로
        </Button>
      </Group>
    </Stack>
  );
}
