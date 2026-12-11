import { useEffect, useRef, useState } from 'react';
import { Alert, Autocomplete, Badge, Button, Card, Group, PasswordInput, SegmentedControl, Select, Stack, Switch, TagsInput, Text, TextInput, Textarea, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useApp } from '@/store';
import type { PermissionMode, Settings } from '@/api/types';

const MODES: { value: PermissionMode; label: string }[] = [
  { value: 'default', label: '기본 — 위험한 작업은 승인 질문' },
  { value: 'acceptEdits', label: '편집 자동허용 — 파일 수정은 묻지 않음' },
  { value: 'plan', label: '계획 모드 — 실행 없이 계획만' },
  { value: 'bypassPermissions', label: '권한 검사 끔 — 승인 질문 자체가 없음 (위험)' },
];

export function SettingsView() {
  const settings = useApp(s => s.settings);
  const inspect = useApp(s => s.inspect);
  const inspecting = useApp(s => s.inspecting);
  const save = useApp(s => s.saveSettings);
  const runInspect = useApp(s => s.runInspect);
  const [f, setF] = useState<Settings | null>(settings);
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);

  // 서버 설정이 바뀌면(헤더의 자동승인 스위치 등) 고치던 내용이 없을 때만 폼을 맞춘다
  const base = useRef(settings);
  useEffect(() => {
    setF(prev => (!prev || JSON.stringify(prev) === JSON.stringify(base.current) ? settings : prev));
    base.current = settings;
  }, [settings]);
  if (!f || !settings) return <Text p="lg" c="dimmed">불러오는 중…</Text>;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF(s => (s ? { ...s, [k]: v } : s));
  const dirty = JSON.stringify(f) !== JSON.stringify(settings) || apiKey !== '';

  const submit = async (thenTest = false) => {
    setSaving(true);
    try {
      const { hasApiKey: _h, resolvedClaudePath: _r, recentProjects: _p, sdk: _s, ...patch } = f;
      await save({ ...patch, ...(apiKey ? { apiKey } : {}) });
      setApiKey('');
      setF(useApp.getState().settings); // 서버가 정리한 값(절대 경로 등)으로 맞춘다
      notifications.show({ color: 'teal', message: '설정을 저장했습니다' });
      if (thenTest) await runInspect();
    } catch (e) {
      notifications.show({ color: 'red', message: (e as Error).message });
    } finally { setSaving(false); }
  };

  const modelOptions = [{ value: '', label: 'Claude Code 기본값' }, ...(inspect?.models ?? []).filter(m => m.value !== 'default').map(m => ({ value: m.value, label: `${m.displayName || m.value} (${m.value})` }))];

  return (
    <Stack p="lg" gap="lg" maw={860}>
      <Group justify="space-between">
        <Title order={3}>설정</Title>
        <Group>
          <Button variant="default" onClick={() => { setF(settings); setApiKey(''); }} disabled={!dirty}>되돌리기</Button>
          <Button onClick={() => submit()} loading={saving} disabled={!dirty}>저장</Button>
        </Group>
      </Group>

      <Card withBorder padding="lg">
        <Group justify="space-between" mb="sm">
          <Title order={5}>Claude 연결</Title>
          {inspect && <Badge color={inspect.ok ? 'teal' : 'red'} variant="light" tt="none">{inspect.ok ? `연결됨 · ${inspect.account?.email ?? inspect.account?.apiKeySource ?? ''}` : '연결 실패'}</Badge>}
        </Group>
        <Stack gap="sm">
          <div>
            <Text size="sm" fw={500} mb={4}>연결 방식</Text>
            <SegmentedControl value={f.authMode} onChange={v => set('authMode', v as Settings['authMode'])}
              data={[{ value: 'cli', label: 'claude 로그인 계정 (구독)' }, { value: 'apiKey', label: 'Anthropic API 키' }]} />
            <Text size="xs" c="dimmed" mt={4}>
              {f.authMode === 'cli' ? '터미널에서 claude 에 로그인한 계정을 그대로 씁니다. 로그인이 안 되어 있으면 터미널에서 claude 를 실행해 /login 하세요.' : 'API 키로 연결합니다. 키는 이 컴퓨터의 .data/settings.json 에만 저장되고 화면으로 다시 보내지 않습니다.'}
            </Text>
          </div>
          {f.authMode === 'apiKey' && (
            <PasswordInput label="API 키" placeholder={settings.hasApiKey ? '저장된 키가 있습니다 (바꿀 때만 입력)' : 'sk-ant-…'} value={apiKey} onChange={e => setApiKey(e.currentTarget.value)} />
          )}
          <TextInput label="claude 실행 파일 경로 (선택)"
            description={settings.sdk.bundled
              ? `비우면 Agent SDK ${settings.sdk.version ?? ''} 에 들어 있는 Claude Code 를 씁니다 (${settings.sdk.platform}). 로그인·설정(~/.claude)은 터미널의 claude 와 같습니다.`
              : `이 컴퓨터(${settings.sdk.platform})용 Claude Code 가 SDK 에 없습니다. claudeCodeWeb 폴더에서 npm install 을 다시 하거나, 여기에 claude 실행 파일(Windows 는 claude.exe) 경로를 넣으세요.`}
            placeholder={settings.sdk.bundled ? 'SDK 내장 사용' : '예: C:\\Users\\나\\.local\\bin\\claude.exe'}
            error={!settings.sdk.bundled && !f.claudePath ? 'Claude Code 실행 파일이 없습니다' : undefined}
            value={f.claudePath} onChange={e => set('claudePath', e.currentTarget.value)} />
          <Select label="모델" data={modelOptions} value={f.model} onChange={v => set('model', v ?? '')} allowDeselect={false} />
          <Textarea label="추가 환경변수" description="한 줄에 KEY=VALUE (예: HTTPS_PROXY=…, CLAUDE_CODE_MAX_OUTPUT_TOKENS=…)" autosize minRows={2} ff="monospace" value={f.extraEnv} onChange={e => set('extraEnv', e.currentTarget.value)} />
          <Group>
            <Button variant="light" onClick={() => (dirty ? submit(true) : runInspect())} loading={inspecting || saving}>{dirty ? '저장하고 연결 테스트' : '연결 테스트'}</Button>
            {inspect && <Text size="xs" c="dimmed">마지막 확인 {new Date(inspect.checkedAt).toLocaleString('ko-KR')} {inspect.version ? `· ${inspect.version}` : ''}</Text>}
          </Group>
          {inspect && !inspect.ok && <Alert color="red" p="sm"><pre style={{ whiteSpace: 'pre-wrap', margin: 0, fontSize: 12 }}>{inspect.error}</pre></Alert>}
        </Stack>
      </Card>

      <Card withBorder padding="lg">
        <Title order={5} mb="sm">프로젝트 · 문서</Title>
        <Stack gap="sm">
          <Autocomplete label="프로젝트 폴더" description="명령이 실행되는 폴더 (Claude Code 의 작업 폴더)" data={settings.recentProjects} value={f.projectDir} onChange={v => set('projectDir', v)} />
          <TextInput label="문서(MD) 폴더" description="프로젝트 안의 상대 경로. Claude 가 만드는 md 와 명령 결과 md 가 여기에 쌓입니다." value={f.mdDir} onChange={e => set('mdDir', e.currentTarget.value)} />
          <Switch label="명령이 끝나면 결과를 md 로 저장" description="Claude 가 이번에 문서 폴더에 md 를 직접 썼거나 답이 짧으면(200자 미만) 만들지 않습니다." checked={f.saveResultMd} onChange={e => set('saveResultMd', e.currentTarget.checked)} />
        </Stack>
      </Card>

      <Card withBorder padding="lg">
        <Title order={5} mb="sm">권한 · 자동승인</Title>
        <Stack gap="sm">
          <Select label="권한 모드" data={MODES} value={f.permissionMode} onChange={v => set('permissionMode', (v as PermissionMode) ?? 'default')} allowDeselect={false} />
          <Switch color="orange" label="모든 승인 질문에 자동 허용" description="Claude 가 도구 사용 승인을 물으면 이 프로그램이 바로 '허용'으로 답합니다. 자동 허용한 내역은 대화 로그에 남습니다." checked={f.autoApprove} onChange={e => set('autoApprove', e.currentTarget.checked)} />
          <Switch label="Claude 의 선택 질문에도 자동 답변 (첫 번째 선택지)" description="AskUserQuestion 질문을 묻지 않고 첫 번째(추천) 선택지로 답합니다." checked={f.autoAnswerQuestions} onChange={e => set('autoAnswerQuestions', e.currentTarget.checked)} />
          <TagsInput label="차단 규칙" description="자동승인이어도 항상 막을 도구 규칙 (Claude Code 권한 규칙 형식, 예: Bash(rm -rf:*), Bash(git push:*), WebFetch)" value={f.denyRules} onChange={v => set('denyRules', v)} clearable />
          {(f.autoApprove || f.permissionMode === 'bypassPermissions') && (
            <Alert color="orange" p="sm">
              자동승인 상태에서는 파일 삭제·명령 실행·네트워크 호출이 묻지 않고 실행됩니다. 중요한 프로젝트라면 git 으로 커밋해 두고 쓰세요.
            </Alert>
          )}
        </Stack>
      </Card>
    </Stack>
  );
}
