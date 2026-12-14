import { useEffect } from 'react';
import { Accordion, Box, Button, Group, Loader, Modal, SegmentedControl, Stack, Text, useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { useUiStore } from '@/app/uiStore';
import { NumberField, SelectField } from '@/components';
import { useConfigField, useConfigStore } from '../config/configStore';
import { PRESET_OPTIONS } from '../config/presets';
import { ClaudeLlmPanel } from '../llm/ClaudeLlmPanel';
import { useClaudeLlmStore } from '../llm/llmStore';
import { ContextSettings } from './ContextSettings';
import { HarnessSettings } from './HarnessSettings';
import { PromptSettings } from './PromptSettings';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Group justify="space-between" wrap="nowrap" gap="md">
      <Text size="sm" fw={600} style={{ flex: 'none' }}>{label}</Text>
      <Group gap="xs" wrap="nowrap" miw={0} justify="flex-end">{children}</Group>
    </Group>
  );
}

/** LLM: 모델 이름 + 실제 호출 결과(점 색) + 확인 버튼 */
function LlmRow() {
  const info = useClaudeLlmStore(s => s.info);
  const probe = useClaudeLlmStore(s => s.probe);
  const runProbe = useClaudeLlmStore(s => s.runProbe);
  const probed = probe.state === 'ok' && !('error' in probe.result) ? probe.result.model : null;
  const model = info ? probed || info.model || info.resolvedModel || '기본 모델' : '읽는 중…';
  const color = probe.state === 'ok' ? 'green' : probe.state === 'fail' ? 'red' : probe.state === 'checking' ? 'yellow' : 'gray';
  const state = probe.state === 'ok' ? '정상' : probe.state === 'fail' ? '연결 실패' : probe.state === 'checking' ? '확인 중' : '확인 전';
  return (
    <Row label="LLM">
      {probe.state === 'checking' ? <Loader size={10} /> : <Box w={8} h={8} style={{ borderRadius: 4, flex: 'none', background: `var(--mantine-color-${color}-filled)` }} />}
      <Text size="sm" ff="monospace" truncate="end">{model}</Text>
      <Text size="xs" c={probe.state === 'fail' ? 'red' : 'dimmed'} style={{ flex: 'none' }}>{state}</Text>
      <Button size="compact-sm" variant="default" loading={probe.state === 'checking'} onClick={() => void runProbe()} style={{ flex: 'none' }}>확인</Button>
    </Row>
  );
}

function ThemeRow() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <Row label="화면">
      <SegmentedControl
        size="xs"
        value={colorScheme}
        onChange={v => setColorScheme(v as MantineColorScheme)}
        data={[{ value: 'auto', label: '시스템' }, { value: 'light', label: '밝게' }, { value: 'dark', label: '어둡게' }]}
      />
    </Row>
  );
}

/** 설정: 늘 보는 것 셋(LLM · 실행 방식 · 화면)만 위에, 나머지는 "고급"에 접어 둔다 */
export function SettingsModal() {
  const { settingsOpened, closeSettings } = useUiStore();
  const loadLlm = useClaudeLlmStore(s => s.load);
  const preset = useConfigStore(s => s.cfg.preset);
  const applyPreset = useConfigStore(s => s.applyPreset);
  const concurrency = useConfigField('concurrency');

  // 열 때마다 Claude Code 설정을 다시 읽는다 (밖에서 settings.json 을 고쳤을 수 있음)
  useEffect(() => {
    if (settingsOpened) loadLlm();
  }, [settingsOpened, loadLlm]);

  return (
    <Modal opened={settingsOpened} onClose={closeSettings} title={<Text fw={700}>설정</Text>} size={720}>
      <Stack gap="md">
        <LlmRow />
        <Row label="실행 방식">
          <SelectField options={PRESET_OPTIONS} value={preset} onChange={applyPreset} w={240} aria-label="실행 방식" />
        </Row>
        <Row label="동시 실행">
          <NumberField min={1} max={8} w={90} aria-label="동시 실행 수" {...concurrency} />
        </Row>
        <ThemeRow />

        <Accordion variant="contained" mt="sm" chevronPosition="right">
          <Accordion.Item value="adv">
            <Accordion.Control><Text size="sm" c="dimmed">고급 — 실행 명령 · 프롬프트 · 규칙 · LLM 자세히</Text></Accordion.Control>
            <Accordion.Panel>
              <Accordion variant="default" chevronPosition="right">
                <Accordion.Item value="harness">
                  <Accordion.Control>실행 명령 · 환경변수</Accordion.Control>
                  <Accordion.Panel><HarnessSettings /></Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="prompt">
                  <Accordion.Control>프롬프트</Accordion.Control>
                  <Accordion.Panel><PromptSettings /></Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="context">
                  <Accordion.Control>컨텍스트 · 규칙</Accordion.Control>
                  <Accordion.Panel><ContextSettings /></Accordion.Panel>
                </Accordion.Item>
                <Accordion.Item value="llm">
                  <Accordion.Control>LLM 자세히</Accordion.Control>
                  <Accordion.Panel><ClaudeLlmPanel /></Accordion.Panel>
                </Accordion.Item>
              </Accordion>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </Stack>
    </Modal>
  );
}
