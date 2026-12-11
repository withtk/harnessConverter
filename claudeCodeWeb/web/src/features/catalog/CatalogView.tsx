import { useMemo, useState } from 'react';
import { Accordion, Alert, Badge, Button, Card, Group, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useApp } from '@/store';
import type { Command, McpServer } from '@/api/types';

const MCP_COLOR: Record<McpServer['status'], string> = { connected: 'teal', failed: 'red', 'needs-auth': 'yellow', pending: 'gray', disabled: 'gray' };
const MCP_LABEL: Record<McpServer['status'], string> = { connected: '연결됨', failed: '실패', 'needs-auth': '인증 필요', pending: '연결 중', disabled: '꺼짐' };

const copyCmd = (name: string) => {
  navigator.clipboard?.writeText(`/${name} `);
  notifications.show({ message: `/${name} 를 복사했습니다. 대화 입력창에 붙여 넣으세요.` });
};

function CommandGrid({ items }: { items: Command[] }) {
  return (
    <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing="xs">
      {items.map(c => (
        <Card key={c.name} withBorder padding="sm" radius="md" style={{ cursor: 'pointer' }} onClick={() => copyCmd(c.name)} title="클릭하면 /이름 을 복사합니다">
          <Group gap={6} wrap="nowrap">
            <Text fw={600} size="sm" ff="monospace" truncate>/{c.name}</Text>
            {c.argumentHint && <Text size="xs" c="dimmed" ff="monospace" truncate>{c.argumentHint}</Text>}
          </Group>
          <Text size="xs" c="dimmed" lineClamp={3} mt={4}>{c.description.replace(/\s*\([^()]+\)\s*$/, '')}</Text>
        </Card>
      ))}
    </SimpleGrid>
  );
}

export function CatalogView() {
  const inspect = useApp(s => s.inspect);
  const inspecting = useApp(s => s.inspecting);
  const runInspect = useApp(s => s.runInspect);
  const [q, setQ] = useState('');

  const match = (c: { name: string; description?: string }) => !q || `${c.name} ${c.description ?? ''}`.toLowerCase().includes(q.toLowerCase());
  const skillGroups = useMemo(() => {
    const g = new Map<string, Command[]>();
    for (const s of inspect?.skills ?? []) if (match(s)) g.set(s.source, [...(g.get(s.source) ?? []), s]);
    return [...g.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [inspect, q]);

  const refresh = () => runInspect().catch(e => notifications.show({ color: 'red', message: (e as Error).message }));

  return (
    <Stack p="lg" gap="lg" maw={1200}>
      <Group justify="space-between">
        <div>
          <Title order={3}>MCP · 스킬</Title>
          <Text size="sm" c="dimmed">
            현재 프로젝트에서 Claude Code 가 쓰는 MCP 서버와 스킬입니다. 프롬프트를 보내지 않고 조회하므로 토큰이 들지 않습니다.
            {inspect && ` · 확인 ${new Date(inspect.checkedAt).toLocaleTimeString('ko-KR')}`}
          </Text>
        </div>
        <Group>
          <TextInput placeholder="이름·설명 검색" value={q} onChange={e => setQ(e.currentTarget.value)} />
          <Button onClick={refresh} loading={inspecting} variant="light">다시 확인</Button>
        </Group>
      </Group>

      {!inspect && <Text c="dimmed">확인 중…</Text>}
      {inspect && !inspect.ok && <Alert color="red" title="Claude Code 에 연결하지 못했습니다"><pre style={{ whiteSpace: 'pre-wrap', margin: 0, fontSize: 12 }}>{inspect.error}</pre></Alert>}

      {inspect?.ok && (
        <>
          <Card withBorder padding="md">
            <Group gap="xl">
              <div><Text size="xs" c="dimmed">계정</Text><Text size="sm" fw={600}>{inspect.account?.email ?? (inspect.account?.apiKeySource && inspect.account.apiKeySource !== 'none' ? `API 키 (${inspect.account.apiKeySource})` : '-')}</Text></div>
              <div><Text size="xs" c="dimmed">요금제</Text><Text size="sm" fw={600}>{inspect.account?.subscriptionType ?? '-'}</Text></div>
              <div><Text size="xs" c="dimmed">버전</Text><Text size="sm" fw={600}>{inspect.version ?? '-'}</Text></div>
              <div><Text size="xs" c="dimmed">출력 스타일</Text><Text size="sm" fw={600}>{inspect.outputStyle ?? '-'}</Text></div>
              <div><Text size="xs" c="dimmed">쓸 수 있는 모델</Text><Text size="sm" fw={600}>{inspect.models?.map(m => m.value).join(', ')}</Text></div>
            </Group>
          </Card>

          <section>
            <Title order={4} mb="xs">MCP 서버 <Text span c="dimmed" size="sm">{inspect.mcp?.filter(m => m.status === 'connected').length}/{inspect.mcp?.length} 연결</Text></Title>
            {inspect.mcp?.length ? (
              <Accordion variant="separated" multiple>
                {inspect.mcp.filter(match).map(m => (
                  <Accordion.Item key={m.name} value={m.name}>
                    <Accordion.Control>
                      <Group gap="sm" wrap="nowrap">
                        <Badge color={MCP_COLOR[m.status]} variant="light" tt="none" w={84}>{MCP_LABEL[m.status]}</Badge>
                        <Text fw={600} size="sm">{m.name}</Text>
                        <Badge size="xs" variant="outline" color="gray" tt="none">{m.scope ?? m.source}</Badge>
                        {m.transport && <Badge size="xs" variant="outline" color="gray" tt="none">{m.transport}</Badge>}
                        <Text size="xs" c="dimmed">도구 {m.tools.length}개</Text>
                        {m.serverInfo && <Text size="xs" c="dimmed">{m.serverInfo.name} {m.serverInfo.version}</Text>}
                      </Group>
                    </Accordion.Control>
                    <Accordion.Panel>
                      {m.error && <Alert color="red" p="xs" mb="xs"><Text size="xs">{m.error}</Text></Alert>}
                      {m.status === 'needs-auth' && <Text size="xs" c="dimmed" mb="xs">터미널에서 <code>claude</code> 를 열고 <code>/mcp</code> 로 인증하세요.</Text>}
                      {m.tools.length === 0 ? <Text size="xs" c="dimmed">보이는 도구가 없습니다</Text> : (
                        <Stack gap={4}>
                          {m.tools.map(t => (
                            <Group key={t.name} gap="xs" wrap="nowrap" align="flex-start">
                              <Text size="xs" ff="monospace" fw={600} style={{ whiteSpace: 'nowrap' }}>{t.name}</Text>
                              <Text size="xs" c="dimmed" lineClamp={2}>{t.description}</Text>
                            </Group>
                          ))}
                        </Stack>
                      )}
                    </Accordion.Panel>
                  </Accordion.Item>
                ))}
              </Accordion>
            ) : <Text size="sm" c="dimmed">연결된 MCP 서버가 없습니다</Text>}
          </section>

          <section>
            <Title order={4} mb="xs">스킬 <Text span c="dimmed" size="sm">{inspect.skills?.length}개 · 카드를 누르면 /이름 복사</Text></Title>
            <Stack gap="md">
              {skillGroups.map(([src, items]) => (
                <div key={src}>
                  <Text size="sm" fw={600} c="dimmed" mb={6}>{src} ({items.length})</Text>
                  <CommandGrid items={items} />
                </div>
              ))}
              {skillGroups.length === 0 && <Text size="sm" c="dimmed">해당하는 스킬이 없습니다</Text>}
            </Stack>
          </section>

          <Accordion variant="contained">
            {!!inspect.agents?.length && (
              <Accordion.Item value="agents">
                <Accordion.Control>서브에이전트 ({inspect.agents.length})</Accordion.Control>
                <Accordion.Panel>
                  <Stack gap={4}>{inspect.agents.filter(match).map(a => <Group key={a.name} gap="xs" wrap="nowrap" align="flex-start"><Text size="xs" ff="monospace" fw={600}>{a.name}</Text><Text size="xs" c="dimmed" lineClamp={2}>{a.description}</Text></Group>)}</Stack>
                </Accordion.Panel>
              </Accordion.Item>
            )}
            <Accordion.Item value="builtin">
              <Accordion.Control>내장 명령 ({inspect.builtinCommands?.length})</Accordion.Control>
              <Accordion.Panel><CommandGrid items={(inspect.builtinCommands ?? []).filter(match)} /></Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </>
      )}
    </Stack>
  );
}
