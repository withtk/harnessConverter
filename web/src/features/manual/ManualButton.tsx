import type { ReactNode } from 'react';
import { ActionIcon, Alert, Badge, Button, Modal, Stack, Tabs, Text, Timeline, Tooltip } from '@mantine/core';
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

/** 어디에 있는지 — 헤더·사이드바·탭 이름 */
function Where({ children }: { children: ReactNode }) {
  return <Text component="span" size="xs" c="dimmed">({children})</Text>;
}

interface Step { title: ReactNode; body: ReactNode }

function Steps({ steps, color }: { steps: Step[]; color: string }) {
  return (
    <Timeline active={steps.length} bulletSize={22} lineWidth={2} color={color}>
      {steps.map((s, i) => (
        <Timeline.Item key={i} bullet={<Text size="xs" fw={700}>{i + 1}</Text>} title={<Text size="sm" fw={600}>{s.title}</Text>}>
          <Text size="sm" c="dimmed" component="div" mt={2}>{s.body}</Text>
        </Timeline.Item>
      ))}
    </Timeline>
  );
}

const SETUP: Step[] = [
  {
    title: <>LLM 연결 확인 <Where>헤더</Where></>,
    body: <><B>설정</B> → LLM 탭 → <B>실제 호출 테스트 (claude -p)</B>. 응답이 오면 연결된 것입니다. 처음 한 번만 하면 됩니다.</>,
  },
  {
    title: <>경로 입력 → <B>AS-IS 스캔</B> <Where>사이드바 1. 경로</Where></>,
    body: <>AS-IS 프로젝트 루트(읽기만 함)와 TO-BE 출력 루트(결과를 쓰는 곳)를 넣고 스캔합니다. 대상 파일 탭에 JSP 목록이 뜹니다. 빠진 폴더가 있다고 나오면 <B>포함해서 다시 스캔</B>.</>,
  },
  {
    title: <><B>AS-IS 분석</B> <Where>사이드바 2. AS-IS 분석</Where></>,
    body: <>프로젝트 전체를 훑어 프로필(구조·관례 요약)을 만듭니다. 끝나면 <B>프로필 보기</B>로 확인합니다. AS-IS가 바뀌면 <B>다시 분석</B>.</>,
  },
  {
    title: <>컨텍스트 입력 (선택) <Where>사이드바 3. 컨텍스트</Where></>,
    body: <>레거시 구성, 공통 모듈 위치, 지켜야 할 규칙을 적으면 모든 실행에 들어갑니다. 누를 버튼은 없고 입력하면 저장됩니다.</>,
  },
];

const LEARN: Step[] = [
  {
    title: <>헤더에서 <B>학습</B> 선택</>,
    body: <>헤더가 보라색으로 바뀝니다.</>,
  },
  {
    title: <>파일 고르기 <Where>대상 파일 탭</Where></>,
    body: <>필터 <B>미학습</B>을 누르고 대표 JSP를 몇 개만 체크합니다. 한 번에 많이 고르면 종합 품질이 떨어집니다.</>,
  },
  {
    title: <><B>학습 실행</B></>,
    body: <>경고가 있을 때만 확인창이 뜨고, 거기서 한 번 더 <B>학습 실행</B>. 진행은 실행 탭에서 보고, 멈추려면 <B>중지</B>.</>,
  },
  {
    title: <>결과 승인 <Where>학습 결과 탭</Where></>,
    body: (
      <>
        승인 대기 라운드를 열어 요약·노트·프로필 변경을 보고 고릅니다.
        <Stack gap={4} mt={6}>
          <span><B>승인</B> 개정안을 프로필에 반영</span>
          <span><B>고쳐서 승인</B> → 고친 뒤 <B>검증 후 승인</B></span>
          <span><B>버리기</B> 이번 라운드를 반영하지 않음</span>
          <span><B>종합만 다시 실행</B> 종합이 실패했을 때</span>
        </Stack>
      </>
    ),
  },
];

const CODE: Step[] = [
  {
    title: <>헤더에서 <B>코드 작성</B> 선택</>,
    body: <>필요하면 사이드바 4. 기준 구현·화면 매핑에 본보기 코드와 퍼블리싱 화면 경로를 적습니다.</>,
  },
  {
    title: <>BE 만들기: <B>1. BE</B> → <B>BE 실행</B> <Where>대상 파일 탭</Where></>,
    body: <>파일을 체크하고 단계 <B>1. BE</B>에서 <B>BE 실행</B> → 확인창의 <B>BE 실행</B>. backend와 BE 인계 문서(API·타입·화면 동작)를 씁니다. frontend는 아직 쓰지 않습니다.</>,
  },
  {
    title: <>결과 보고 <B>BE 확인</B></>,
    body: <>결과 파일 탭에서 backend와 인계 문서를 확인합니다. 괜찮으면 대상 파일 탭에서 필터 <B>확인 대기</B> → 파일 체크 → <B>BE 확인</B>. 잘못 눌렀으면 <B>확인 취소</B>.</>,
  },
  {
    title: <>FE 만들기: <B>2. FE</B> → <B>FE 실행</B></>,
    body: <>단계 <B>2. FE</B>로 바꾸고 <B>FE 실행</B> → 확인창의 <B>FE 실행</B>. BE 확인된 파일만 실행되고, 나머지는 확인창에서 빠진다고 알려 줍니다.</>,
  },
  {
    title: <>결과 확인 <Where>결과 파일 탭</Where></>,
    body: <>필터 <B>FE 완료</B>로 끝난 파일을 봅니다. BE를 다시 실행하면 확인이 풀리고 <B>FE 다시</B> 표시가 붙으니, 다시 <B>BE 확인</B> → FE 순서로 돌리면 됩니다.</>,
  },
];

const ETC: [ReactNode, string][] = [
  [<B>중지</B>, '실행 탭. 돌고 있는 작업을 멈춥니다'],
  [<B>전체</B>, '대상 파일 탭. 보이는 파일을 한 번에 체크·해제 (경로 필터와 함께 쓰면 폴더 단위 선택)'],
  [<B>조각</B>, '대상 파일 탭 필터. include로만 쓰이는 JSP 조각. 보통은 이관 대상에서 뺍니다'],
  [<B>새로고침</B>, '결과 파일·학습 결과 탭. 밖에서 파일을 고쳤을 때 다시 읽기'],
  [<B>하네스·프롬프트 기본값으로</B>, '설정 → 프롬프트 템플릿. 바꾼 프롬프트를 처음 상태로'],
  [<Badge component="span" variant="filled" radius="xl" size="md">말풍선</Badge>, '오른쪽 아래. 사용법을 물어볼 수 있습니다'],
];

/** 설명서 본문 — 항상 1번 탭 "처음 한 번"부터 연다 */
export function ManualBody() {
  return (
    <Tabs defaultValue="setup">
      <Tabs.List mb="md">
        <Tabs.Tab value="setup">처음 한 번</Tabs.Tab>
        <Tabs.Tab value="learn" color="violet">학습</Tabs.Tab>
        <Tabs.Tab value="code">코드 작성</Tabs.Tab>
        <Tabs.Tab value="etc" color="gray">그 밖의 버튼</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="setup">
        <Text size="sm" mb="md">학습·코드 작성 모두 이 준비가 먼저입니다.</Text>
        <Steps steps={SETUP} color="gray" />
      </Tabs.Panel>
      <Tabs.Panel value="learn">
        <Text size="sm" mb="md">대표 JSP 몇 개로 이 프로젝트의 이관 규칙을 학습시킵니다. TO-BE에는 <code>.harness/</code> 아래 문서만 씁니다.</Text>
        <Steps steps={LEARN} color="violet" />
        <Alert color="violet" variant="light" p="xs" mt="md">사람이 꼭 판단할 곳은 4번 승인입니다. 승인 전에는 다음 라운드도 기존 프로필로 학습합니다.</Alert>
      </Tabs.Panel>
      <Tabs.Panel value="code">
        <Text size="sm" mb="md">학습한 지식으로 실제 코드를 씁니다. BE를 먼저 만들고, 사람이 확인한 파일만 FE로 넘어갑니다.</Text>
        <Steps steps={CODE} color="blue" />
        <Alert color="blue" variant="light" p="xs" mt="md">사람이 꼭 판단할 곳은 3번 BE 확인입니다. AS-IS는 읽기만 하고 결과는 TO-BE 출력 루트에만 씁니다.</Alert>
      </Tabs.Panel>
      <Tabs.Panel value="etc">
        <Stack gap="sm">
          {ETC.map(([k, v], i) => (
            <div key={i}>
              {k} <Text component="span" size="sm" c="dimmed" ml={6}>{v}</Text>
            </div>
          ))}
        </Stack>
      </Tabs.Panel>
    </Tabs>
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
      <Modal opened={opened} onClose={close} title="설명서: 누를 버튼 순서" size={720}>
        {opened && <ManualBody />}
      </Modal>
    </>
  );
}
