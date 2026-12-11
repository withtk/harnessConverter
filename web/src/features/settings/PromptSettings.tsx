import { Button, Code, Group, Stack, Text } from '@mantine/core';
import { TextAreaField } from '@/components';
import { toast } from '@/lib/notify';
import { useConfigStore } from '../config/configStore';
import { ANALYZE_PLACEHOLDERS, LEARN_PLACEHOLDERS } from '../config/presets';
import { useKindTab } from './KindTabs';

/** 프롬프트는 종류마다 따로: 전공정(Vert.x) · 후공정(JSP). 처음엔 지금 연 프로젝트의 종류가 보인다 */
export function PromptSettings() {
  const resetHarness = useConfigStore(s => s.resetHarness);
  const { tabs, field } = useKindTab();
  return (
    <Stack gap="sm">
      {tabs}
      <TextAreaField label="전체 구조 분석 프롬프트 (프로필 작성 지시)" help="analyzePrompt" rows={14} {...field('analyze')} />
      <Text size="xs" c="dimmed" component="div">
        <Group gap={4}>
          치환자: {ANALYZE_PLACEHOLDERS.map(p => <Code key={p}>{`{{${p}}}`}</Code>)}. 실행 명령은 하네스 실행 탭의 명령을 그대로 씁니다.
        </Group>
      </Text>
      <TextAreaField label="파일별 분석 프롬프트 (분석 노트 작성 지시)" help="learnFilePrompt" rows={14} {...field('learnFile')} />
      <TextAreaField label="종합 프롬프트 (프로필 개정안 + 분석 요약 지시)" help="learnMergePrompt" rows={14} {...field('learnMerge')} />
      <Text size="xs" c="dimmed" component="div">
        <Group gap={4}>
          치환자: {LEARN_PLACEHOLDERS.map(p => <Code key={p}>{`{{${p}}}`}</Code>)}. 파일별은 <Code>{'{{notePath}}'}</Code>, 종합은 <Code>{'{{notes}}'}</Code> 등을 씁니다. 모르는 치환자는 빈 문자열이 되고 실행 로그에 경고가 남습니다.
        </Group>
      </Text>
      <Group>
        <Button
          variant="default"
          onClick={() => { resetHarness(); toast('하네스·프롬프트(전공정·후공정 모두)를 기본값으로 되돌렸습니다'); }}
        >
          하네스·프롬프트 기본값으로
        </Button>
      </Group>
    </Stack>
  );
}
