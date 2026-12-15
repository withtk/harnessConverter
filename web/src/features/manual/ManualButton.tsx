import type { ReactNode } from 'react';
import { ActionIcon, Badge, Menu, Modal, Stack, Text, Timeline } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconHelpCircle } from '@/components/icons';
import { useAssistantStore } from '../assistant/assistantStore';

/** 화면에 있는 버튼 이름 그대로 — 설명서에서 "이걸 누르세요"를 눈에 띄게 */
function B({ children }: { children: ReactNode }) {
  return (
    <Badge component="span" variant="default" radius="sm" tt="none" fw={600} size="md" style={{ verticalAlign: 'baseline' }}>
      {children}
    </Badge>
  );
}

interface Step { title: ReactNode; body: ReactNode }

function Steps({ steps }: { steps: Step[] }) {
  return (
    <Timeline active={steps.length} bulletSize={22} lineWidth={2} color="violet">
      {steps.map((s, i) => (
        <Timeline.Item key={i} bullet={<Text size="xs" fw={700}>{i + 1}</Text>} title={<Text size="sm" fw={600}>{s.title}</Text>}>
          <Text size="sm" c="dimmed" component="div" mt={2}>{s.body}</Text>
        </Timeline.Item>
      ))}
    </Timeline>
  );
}

const STEPS: Step[] = [
  { title: <>프로젝트 열기</>, body: <>위쪽 프로젝트 이름을 눌러 AS-IS 폴더를 고릅니다. JSP인지 Vert.x인지는 알아서 정합니다. Vert.x는 레포 하나씩 엽니다.</> },
  { title: <><B>전체 구조 분석</B> (처음 한 번)</>, body: <>프로젝트 구조를 익혀 프로필을 만듭니다.</> },
  { title: <>매일 <B>다음 5개 분석</B></>, body: <>아직 안 한 화면(Vert.x는 컨트롤러) 5개를 분석합니다. 하나만 하려면 표에서 그 행의 <B>분석</B>.</> },
  { title: <>결과 보기</>, body: <><B>화면</B> 탭: 행마다 API·비즈니스 로직, 누르면 전부와 노트. <B>API</B> 탭: 지금까지 설계된 TO-BE API. 펼치면 요청 · 응답 · 쿼리(있으면).</> },
  { title: <>TO-BE 구현</>, body: <>노트(특히 TO-BE 설계안)를 구현할 LLM에게 넘깁니다.</> },
];

const ETC: [ReactNode, string][] = [
  [<B>⋯</B>, '분석 기록(프로필 개정안 승인) · 전체 구조 프로필 · 아카이브 · 결과 파일 · 실행 로그'],
  [<B>헤더 오른쪽</B>, '상태(실행 중이면 진행·남은 시간, 누르면 실행 로그) · 토큰 · LLM 모델(점 색: 초록 정상 · 빨강 실패)'],
  [<B>⚙</B>, 'LLM 연결 · 실행 방식 · 화면 테마. 고급 설정은 접혀 있습니다'],
];

/** 설명서 본문 */
export function ManualBody() {
  return (
    <Stack gap="lg">
      <Steps steps={STEPS} />
      <Stack gap={6}>
        {ETC.map(([k, v], i) => (
          <div key={i}>
            {k} <Text component="span" size="sm" c="dimmed" ml={6}>{v}</Text>
          </div>
        ))}
      </Stack>
      <Text size="xs" c="dimmed">결과는 콘솔 <code>.profiles/&lt;전공정·후공정&gt;/&lt;AS-IS 폴더 이름&gt;/</code> 에 쌓입니다.</Text>
    </Stack>
  );
}

/** 헤더의 ? : 설명서 · 사용법 질문 */
export function HelpMenu() {
  const [opened, { open, close }] = useDisclosure(false);
  const openAssistant = useAssistantStore(s => s.open);
  return (
    <>
      <Menu position="bottom-end" width={180}>
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" size="lg" aria-label="도움말">
            <IconHelpCircle size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={open}>설명서</Menu.Item>
          <Menu.Item onClick={openAssistant}>사용법 질문</Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <Modal opened={opened} onClose={close} title="설명서" size={560}>
        {opened && <ManualBody />}
      </Modal>
    </>
  );
}
