import { useState } from 'react';
import { Alert, Box, Button, Code, Group, Loader, Stack, Text } from '@mantine/core';
import { IconRefresh } from '@/components/icons';
import { harnessApi } from '@/api/endpoints';
import type { ClaudeTestResult } from '@/api/types';
import { CheckResultLine, KeyValueList, SectionTitle, Toolbar } from '@/components';
import { useConfigStore } from '../config/configStore';
import { ClaudePathSettings } from './ClaudePathSettings';
import { harnessCwd, useClaudeLlmStore } from './llmStore';

const LOCAL_LLM_EXAMPLE = `{
  "env": {
    "ANTHROPIC_BASE_URL": "http://localhost:11434",
    "ANTHROPIC_AUTH_TOKEN": "local",
    "ANTHROPIC_MODEL": "qwen3-coder:30b",
    "ANTHROPIC_DEFAULT_HAIKU_MODEL": "qwen3-coder:30b",
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"
  }
}`;

function TestButton() {
  const cwd = useConfigStore(s => harnessCwd(s.cfg));
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<ClaudeTestResult | { error: string } | null>(null);

  const run = async () => {
    setTesting(true);
    setResult(null);
    try {
      setResult(await harnessApi.testClaude(cwd));
    } catch (e) {
      setResult({ error: (e as Error).message });
    }
    setTesting(false);
  };

  return (
    <>
      <Button variant="default" loading={testing} onClick={run}>실제 호출 테스트 (claude -p)</Button>
      {testing && <Text size="xs" c="dimmed">Claude Code를 한 번 실행하는 중… 로컬 모델은 처음 불러오는 데 시간이 걸릴 수 있습니다</Text>}
      {result && (
        <Box w="100%">
          {'error' in result ? (
            <CheckResultLine label="실제 호출" result={{ ok: false }} detail={result.error} />
          ) : (
            <CheckResultLine
              label="실제 호출"
              result={result}
              detail={[result.model && `모델 ${result.model}`, `${(result.ms / 1000).toFixed(1)}s`, result.text].filter(Boolean).join(' · ')}
            />
          )}
        </Box>
      )}
    </>
  );
}

/** Claude Code 가 쓰는 LLM — 읽기 전용. 바꾸려면 Claude Code 설정을 고친다 */
export function ClaudeLlmPanel() {
  const info = useClaudeLlmStore(s => s.info);
  const loading = useClaudeLlmStore(s => s.loading);
  const load = useClaudeLlmStore(s => s.load);

  if (!info) return <Group justify="center" py="xl"><Loader size="sm" /></Group>;

  return (
    <Stack gap="sm">
      <Text size="sm">
        이 콘솔은 LLM을 고르지 않습니다. 하네스(Claude Code CLI)가 자기 설정대로 연결한 LLM을 그대로 씁니다.
        아래는 실행 위치 <Code>{info.cwd || '(미지정)'}</Code> 기준으로 Claude Code가 읽게 될 값입니다.
      </Text>

      <CheckResultLine label="Claude Code CLI" result={info.cli} detail={info.cli.text} />
      <ClaudePathSettings info={info.claude} onSaved={load} />

      <SectionTitle help="claudeLlm">연결</SectionTitle>
      <KeyValueList
        items={[
          ['LLM', info.provider],
          ['모델', info.model || (info.resolvedModel ? `${info.resolvedModel} (설정 없음 — Claude Code 기본값)` : '기본 모델 (Claude Code가 고름)')],
          ['인증', info.auth],
        ]}
      />

      <SectionTitle>읽은 값</SectionTitle>
      {info.items.length ? (
        <KeyValueList labelWidth={150} items={info.items.map(i => [i.label, i.value, i.source])} />
      ) : (
        <Text size="sm" c="dimmed">LLM 관련 설정이 없습니다 — Anthropic 기본(로그인 계정)을 씁니다.</Text>
      )}

      <SectionTitle>설정 파일</SectionTitle>
      <KeyValueList
        labelWidth={110}
        items={info.files.map(f => [f.scope, f.path, f.error ? `읽기 오류: ${f.error}` : f.exists ? '있음' : '없음'])}
      />

      <Toolbar mt="xs" mb={0}>
        <Button variant="default" leftSection={<IconRefresh size={16} />} loading={loading} onClick={load}>다시 읽기</Button>
        <TestButton />
      </Toolbar>

      <Alert color="blue" variant="light" p="sm" title="로컬 LLM으로 바꾸려면">
        <Text size="xs" mb={6}>
          Claude Code 설정 파일의 <Code>env</Code>에 넣습니다. 모든 곳에 적용하려면 <Code>~/.claude/settings.json</Code>,
          이 이관 작업에만 쓰려면 실행 위치(TO-BE)의 <Code>.claude/settings.local.json</Code>에 넣으세요. 예 (Ollama):
        </Text>
        <Code block fz={11}>{LOCAL_LLM_EXAMPLE}</Code>
        <Text size="xs" mt={6}>
          LLM 서버는 Anthropic Messages API(<Code>/v1/messages</Code>)를 지원해야 합니다(없으면 LiteLLM 프록시). Claude Code는 시스템 프롬프트와 도구
          정의만으로 수만 토큰을 쓰니 컨텍스트 길이를 <b>64k 이상</b>으로 잡고 도구 호출을 지원하는 코딩 모델을 쓰세요.
        </Text>
      </Alert>
    </Stack>
  );
}
