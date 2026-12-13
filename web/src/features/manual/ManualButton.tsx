import type { ReactNode } from 'react';
import { ActionIcon, Badge, Button, Modal, Stack, Text, Timeline, Tooltip } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconBook } from '@/components/icons';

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
  { title: <>프로젝트 열기</>, body: <>헤더의 프로젝트 이름 → AS-IS 폴더 고르고 <B>열기</B>. 종류(<B>전공정</B> Vert.x · <B>후공정</B> JSP)는 하네스가 파일을 보고 정합니다.</> },
  { title: <><B>전체 구조 분석</B></>, body: <>프로젝트 구조를 정리한 프로필을 만듭니다. <B>프로필 보기</B>로 확인합니다. 전공정 표에는 처음부터 .java 컨트롤러가 나오고, 이 단계를 하면 프로필의 "8. 진입점 파일"이 목록에 더해집니다.</> },
  { title: <>표에서 <B>분석</B></>, body: <>분석 현황 표에 모든 화면(전공정은 컨트롤러)이 나옵니다. 아직 안 한 행의 <B>분석</B>을 누릅니다.</> },
  { title: <>결과 확인</>, body: <>분석된 행에 API·비즈니스 로직·데이터가 보입니다. 행을 누르면 전부와 <B>노트 전문</B>. 틀린 곳은 <B>편집</B>.</> },
  { title: <>개정안 승인</>, body: <><B>분석 기록</B>에서 라운드를 열고 <B>승인</B>.</> },
  { title: <>구현 LLM에 넘기기</>, body: <>노트와 프로필 경로를 복사해 TO-BE 쪽 LLM에 줍니다.</> },
];

const ETC: [ReactNode, string][] = [
  [<B>프로필 보기</B>, '오른쪽 목록에서 이전 프로필·다른 프로젝트를 고름. 이전 것은 "이걸로 불러오기"'],
  [<B>완료 목록</B>, '노트가 있는 파일'],
  [<B>결과 파일</B>, '분석 폴더의 파일'],
  [<B>아카이브</B>, '공통 API·SQL·함수 목록'],
  [<B>실행 로그</B>, '진행 상황 · 중지 · 재시도'],
  [<Badge component="span" variant="filled" radius="xl" size="md">말풍선</Badge>, '사용법 질문'],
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
      <Text size="xs" c="dimmed">결과는 콘솔 <code>.profiles/&lt;전공정·후공정&gt;/&lt;AS-IS 폴더 이름&gt;/</code> 에 쌓이고, 두 종류는 섞이지 않습니다.</Text>
    </Stack>
  );
}

/** 헤더의 설명서 버튼 + 팝업. 열면 1번 탭(처음 한 번)부터 보여 준다 */
export function ManualButton() {
  const [opened, { open, close }] = useDisclosure(false);
  return (
    <>
      <Button variant="default" leftSection={<IconBook size={16} />} onClick={open} visibleFrom="sm">
        설명서
      </Button>
      <Tooltip label="설명서">
        <ActionIcon variant="default" size="lg" aria-label="설명서" onClick={open} hiddenFrom="sm">
          <IconBook size={16} />
        </ActionIcon>
      </Tooltip>
      <Modal opened={opened} onClose={close} title="설명서" size={560}>
        {opened && <ManualBody />}
      </Modal>
    </>
  );
}
