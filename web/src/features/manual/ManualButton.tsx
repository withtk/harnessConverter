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

/** 어디에 있는지 — 헤더·단계 탭·팝업 이름 */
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
    title: <>프로젝트 열기 <Where>처음 열면 저절로 뜨는 팝업 · 헤더의 프로젝트 이름</Where></>,
    body: <>AS-IS 소스(읽기만 함), 그중 분석할 폴더, TO-BE(코드를 쓰는 곳 — 분석만 하면 비워도 됨)를 고르고 <B>열기</B>. JSP 목록이 뜹니다. 빠진 폴더가 있다고 나오면 <B>포함해서 다시 스캔</B>.</>,
  },
  {
    title: <><B>전체 구조 분석</B> <Where>1단계 분석 탭</Where></>,
    body: <>프로젝트 전체를 훑어 프로필(구조·관례 요약)을 만듭니다. 끝나면 <B>프로필 보기</B>로 확인합니다. AS-IS가 바뀌면 <B>다시 분석</B>.</>,
  },
  {
    title: <>컨텍스트 (선택) <Where>설정 → 컨텍스트·규칙</Where></>,
    body: <>레거시 구성, 공통 모듈 위치, 지켜야 할 규칙을 적으면 모든 실행에 들어갑니다. 비워 둬도 됩니다.</>,
  },
];

const ANALYZE: Step[] = [
  {
    title: <>JSP 고르기 <Where>1단계 분석 탭</Where></>,
    body: <>목록은 <B>미분석</B>만 보입니다. 대표 JSP 몇 개(권장 1~5)를 체크합니다. 행을 누르면 오른쪽에 그 JSP의 상태가 보입니다.</>,
  },
  {
    title: <><B>분석 실행</B></>,
    body: <>팝업에서 대상·예상 시간을 보고 <B>실행</B>. 진행은 아래에서 올라오는 실행 로그 창에서 보고, 멈추려면 <B>중지</B>. 창을 닫아도 작업은 계속됩니다.</>,
  },
  {
    title: <>결과 보기 <Where>오른쪽 상세 · 분석 기록</Where></>,
    body: <>JSP마다 <B>노트 보기</B>로 분석 노트를 봅니다. 노트를 모아 만든 프로필 개정안은 <B>분석 기록</B>에서 승인합니다.</>,
  },
  {
    title: <>프로필 개정안 승인 <Where>분석 기록</Where></>,
    body: (
      <>
        승인 대기 라운드를 열어 요약·노트·프로필 변경을 보고 고릅니다.
        <Stack gap={4} mt={6}>
          <span><B>승인</B> 개정안을 프로필에 반영</span>
          <span><B>고쳐서 승인</B> → 고친 뒤 <B>검증 후 승인</B></span>
          <span><B>버리기</B> 개정안만 버림 (분석 노트는 남음)</span>
          <span><B>종합만 다시 실행</B> 종합이 실패했을 때</span>
        </Stack>
      </>
    ),
  },
];

const CODE: Step[] = [
  {
    title: <>BE 만들기 <Where>2단계 BE 작성 탭</Where></>,
    body: <>목록은 <B>BE 전</B>만 보입니다. JSP를 체크하고 <B>BE 실행</B>. 팝업에서 기준 구현과 JSP마다 퍼블리싱 화면을 묻습니다(분석 노트에서 찾은 후보로 미리 채워 둠, 비우면 하네스가 찾음). TO-BE를 읽어 구조를 맞추고 backend 묶음·BE 인계 문서·API 목록을 만듭니다(TO-BE에는 아직 쓰지 않음).</>,
  },
  {
    title: <><B>묶음 확인</B> → TO-BE에 삽입</>,
    body: <>필터 <B>삽입 대기</B>에서 JSP를 누르고 상세의 <B>묶음 확인</B>. API마다 코드를 보고 <B>API ID</B>를 넣습니다(Swagger operationId). 파일 목록에서 새 파일·수정·충돌을 본 뒤 TO-BE 폴더를 확인하고 <B>TO-BE에 삽입</B>. 잘못 넣었으면 <B>삽입 되돌리기</B>.</>,
  },
  {
    title: <>FE 만들기 <Where>3단계 FE 작성 탭</Where></>,
    body: <>목록은 <B>FE 대기</B>(BE 묶음을 삽입한 JSP)만 보입니다. 체크하고 <B>FE 실행</B>. 퍼블리싱 화면을 한 번 더 확인합니다.</>,
  },
  {
    title: <>결과 확인</>,
    body: <>필터 <B>FE 완료</B>로 끝난 JSP를 봅니다. BE를 다시 실행하면 새 묶음이 생기고 <B>FE 다시</B> 표시가 붙으니, 새 묶음을 삽입한 뒤 FE를 다시 돌리면 됩니다.</>,
  },
];

const ETC: [ReactNode, string][] = [
  [<B>실행 로그</B>, '단계 도구 줄 오른쪽 · 헤더의 진행 배지. 실행 로그 창을 다시 엽니다'],
  [<B>모두 선택</B>, '목록 위. 보이는 JSP를 한 번에 체크·해제 (경로 필터와 함께 쓰면 폴더 단위 선택)'],
  [<B>조각</B>, '목록 필터. include로만 쓰이는 JSP 조각. 그것을 쓰는 화면과 함께 읽히므로 보통은 따로 돌리지 않습니다'],
  [<B>아카이브</B>, '단계 도구 줄. 공통 API·SQL·RFC·JS 함수 목록'],
  [<B>하네스·프롬프트 기본값으로</B>, '설정 → 프롬프트 템플릿. 바꾼 프롬프트를 처음 상태로'],
  [<Badge component="span" variant="filled" radius="xl" size="md">말풍선</Badge>, '오른쪽 아래. 사용법을 물어볼 수 있습니다'],
];

/** 설명서 본문 — 항상 1번 탭 "처음 한 번"부터 연다 */
export function ManualBody() {
  return (
    <Tabs defaultValue="setup">
      <Tabs.List mb="md">
        <Tabs.Tab value="setup">처음 한 번</Tabs.Tab>
        <Tabs.Tab value="analyze" color="violet">1. 분석</Tabs.Tab>
        <Tabs.Tab value="code">2·3. BE·FE 작성</Tabs.Tab>
        <Tabs.Tab value="etc" color="gray">그 밖의 버튼</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="setup">
        <Text size="sm" mb="md">분석·코드 작성 모두 이 준비가 먼저입니다.</Text>
        <Steps steps={SETUP} color="gray" />
      </Tabs.Panel>
      <Tabs.Panel value="analyze">
        <Text size="sm" mb="md">JSP를 끝까지 따라가 분석 노트를 씁니다. 코드는 쓰지 않고, 노트는 이 콘솔 안 <code>.profiles/&lt;AS-IS별&gt;/screens/&lt;JSP 경로&gt;/</code> 에 씁니다. 같은 AS-IS를 다시 열면 지난 분석이 그대로 보입니다.</Text>
        <Steps steps={ANALYZE} color="violet" />
        <Alert color="violet" variant="light" p="xs" mt="md">사람이 판단할 곳은 4번 승인입니다. 승인 전에는 다음 분석도 기존 프로필로 합니다.</Alert>
      </Tabs.Panel>
      <Tabs.Panel value="code">
        <Text size="sm" mb="md">분석한 지식으로 실제 코드를 씁니다. BE를 먼저 만들고, 사람이 확인한 JSP만 FE로 넘어갑니다.</Text>
        <Steps steps={CODE} color="blue" />
        <Alert color="blue" variant="light" p="xs" mt="md">사람이 판단할 곳은 2번 묶음 확인·삽입입니다. AS-IS는 읽기만 하고, BE는 확인 뒤 삽입할 때만 TO-BE에 들어갑니다.</Alert>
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
