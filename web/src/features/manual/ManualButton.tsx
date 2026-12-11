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
    title: <>LLM 연결 확인 <Where>헤더 오른쪽 LLM 배지</Where></>,
    body: (
      <>
        배지 색이 초록이면 연결된 것입니다 (노랑 확인 중 · 빨강 실패). 빨강이면 배지를 눌러 <B>설정</B> → <B>LLM (Claude Code)</B> 탭에서{' '}
        <B>실제 호출 테스트 (claude -p)</B>로 원인을 봅니다. claude를 못 찾으면 같은 탭에서 실행 파일 경로를 지정합니다.
      </>
    ),
  },
  {
    title: <>프로젝트 열기 <Where>처음 열면 저절로 뜨는 팝업 · 헤더의 프로젝트 이름</Where></>,
    body: (
      <>
        <b>AS-IS</b> 소스 폴더(읽기만 함)와 그중 분석할 폴더를 고르고 <B>열기</B>. <b>TO-BE</b>는 참고용이라 비워도 됩니다
        (넣으면 이미 있는 TO-BE API·퍼블리싱 화면 후보를 노트에 적어 줍니다). 빌드 폴더로 보고 건너뛴 곳에 파일이 있다고 나오면 <B>포함해서 다시 스캔</B>.
      </>
    ),
  },
  {
    title: <>컨텍스트·규칙 (선택) <Where>설정 → 컨텍스트·규칙</Where></>,
    body: <>레거시 구성, 공통 레이아웃 위치, 로그인 세션 이름, API 설계 규칙(경로·응답 형식)을 적으면 모든 분석 실행에 들어갑니다. 비워 둬도 됩니다.</>,
  },
  {
    title: <><B>전체 구조 분석</B> <Where>위 분석 도구 줄 왼쪽</Where></>,
    body: (
      <>
        AS-IS 전체를 훑어 프레임워크·호출 흐름·관례를 정리한 <b>프로필</b>을 만듭니다. 이후 모든 파일별 분석이 이 프로필을 따라갑니다.
        끝나면 <B>프로필 보기</B>로 확인하고, AS-IS가 크게 바뀌었으면 <B>다시 분석</B>.
      </>
    ),
  },
];

const ANALYZE: Step[] = [
  {
    title: <>파일 고르기 <Where>왼쪽 파일 목록</Where></>,
    body: (
      <>
        목록은 처음에 <B>미분석</B>만 보입니다 (<B>분석됨</B> · <B>전체</B> · <B>조각</B>으로 바꿈). 대표 파일를 1~5개 체크합니다 (최대 10개).
        행을 누르면 오른쪽에 그 파일의 상태가 보이고, 거기서 <B>이 파일별 분석</B>으로 하나만 바로 돌릴 수도 있습니다.
      </>
    ),
  },
  {
    title: <><B>분석 실행</B> <Where>목록 아래</Where></>,
    body: <>팝업에서 대상 파일, 출력 위치, 쓰는 LLM, 예상 시간, 주의 사항을 보고 <B>실행</B>. 파일마다 노트를 쓴 뒤 마지막에 노트들을 종합합니다.</>,
  },
  {
    title: <>진행 보기 <Where>헤더 · 실행 로그 창</Where></>,
    body: (
      <>
        실행하면 실행 로그 창이 올라옵니다. 창을 닫아도 작업은 계속되고, 분석 도구 줄 아래 <b>실시간 로그</b>에 지금 태스크의 마지막 몇 줄이 보입니다
        (<B>접기</B>로 한 줄로, <B>전체 로그</B>로 창을 다시 엶). 헤더에는 지금 하는 일(<code>woList.jsp · Read …</code>), 진행 배지(진행 수 · 경과 · 남은 시간),
        토큰 배지가 보이고, 토큰 배지에 마우스를 올리면 입력·캐시·출력과 비용이 나옵니다.
        멈추려면 실행 로그 창의 <B>중지</B>, 실패한 것만 다시는 <B>실패·중지 재시도</B>.
      </>
    ),
  },
  {
    title: <>노트 보기 <Where>오른쪽 상세 · 완료 목록</Where></>,
    body: (
      <>
        파일을 누르고 <B>노트 보기</B>. 노트는 요약 → include 구성 → 서버 호출 목록 → 호출 사슬 → 데이터 → <b>6. TO-BE 설계안</b> → 프로필과 다른 점 → 미확인 순입니다.
        6번이 구현할 LLM에게 줄 API 명세(API 목록·DTO 필드·API별 처리·backend 파일 제안)입니다. 노트가 틀렸으면 <B>편집</B> 탭에서 고칠 수 있습니다.
      </>
    ),
  },
  {
    title: <>프로필 개정안 승인 <Where>분석 도구 줄 → 분석 기록</Where></>,
    body: (
      <>
        보라 숫자가 승인 대기 라운드 수입니다. 라운드를 열어 요약·노트·프로필 변경·검증을 보고 고릅니다.
        <Stack gap={4} mt={6}>
          <span><B>승인</B> 개정안을 프로필에 반영 (이전 프로필은 기록으로 남김)</span>
          <span><B>고쳐서 승인</B> → 고친 뒤 <B>검증 후 승인</B></span>
          <span><B>버리기</B> 개정안만 버림 (분석 노트는 남음)</span>
          <span><B>종합만 다시 실행</B> 종합이 실패했을 때 노트는 그대로 두고 다시</span>
        </Stack>
      </>
    ),
  },
  {
    title: <>다음 파일 · 다시 분석</>,
    body: <>승인한 프로필로 다음 파일들을 고릅니다 (요약의 "다음 라운드 추천" 참고). 같은 파일을 <B>다시 분석</B>하면 새 라운드 노트가 하나 더 생기고, 가장 최근 것이 보입니다.</>,
  },
];

const HANDOFF: Step[] = [
  {
    title: <>넘길 파일 찾기 <Where>분석 도구 줄 → 완료 목록</Where></>,
    body: <>분석 노트가 있는 파일이 최근 라운드 순으로 나옵니다. 경로로 찾고, 행의 <B>노트</B>로 바로 엽니다.</>,
  },
  {
    title: <>노트 경로 복사 <Where>노트 창 위쪽</Where></>,
    body: <>노트 창 위 파일 경로 옆의 복사 아이콘(경로 복사)으로 절대 경로를 복사합니다. 노트는 <code>.profiles/&lt;AS-IS 폴더 이름&gt;/screens/&lt;파일 경로&gt;/note-rN.md</code> 에 있습니다.</>,
  },
  {
    title: <>구현할 LLM에게 넘기기 <Where>이 콘솔 밖</Where></>,
    body: (
      <>
        TO-BE 프로젝트에서 연 LLM(예: Claude Code)에 함께 줍니다.
        <Stack gap={4} mt={6}>
          <span>· 분석 노트 (특히 6번 TO-BE 설계안)</span>
          <span>· 전체 구조 프로필 <code>.profiles/&lt;AS-IS 폴더 이름&gt;/&lt;이름&gt;-profile.md</code> (<B>프로필 보기</B> 창 위에서 경로 복사)</span>
          <span>· 필요하면 설계 규칙 <code>docs/migration/rules/</code></span>
        </Stack>
        <Text size="sm" mt={6}>예: "이 노트 6번의 API를 TO-BE 관례에 맞게 구현해. 모르는 건 7·8번과 AS-IS 원문을 확인해."</Text>
      </>
    ),
  },
  {
    title: <>어떻게 만들지는 그 LLM이 정함</>,
    body: <>이 콘솔은 TO-BE 코드를 쓰지 않습니다. 구현이 노트와 다르게 나와야 하면 노트를 고치거나, 컨텍스트·규칙을 바꿔 다시 분석합니다.</>,
  },
];

const ETC: [ReactNode, string][] = [
  [<B>프로젝트 이름</B>, '헤더 왼쪽. 누르면 AS-IS·분석 폴더·TO-BE를 바꿉니다'],
  [<B>토큰</B>, '헤더. 실행 중엔 이번 작업 누적, 끝나면 "지난 작업" 합계. Claude Code 출력에서 읽으므로 다른 하네스는 안 보입니다. 누르면 실행 로그'],
  [<B>실시간 로그</B>, '실행 중일 때 분석 도구 줄 아래. 지금 태스크의 마지막 4줄. 접기·전체 로그'],
  [<B>실행 로그</B>, '분석 도구 줄 오른쪽 · 헤더의 진행 배지. 실행 로그 창을 다시 엽니다 (원시 로그·자동 스크롤 선택)'],
  [<B>완료 목록</B>, '분석 도구 줄. 분석 노트가 있는 파일 목록. 행을 누르면 그 파일, "노트"는 분석 노트'],
  [<B>결과 파일</B>, '분석 도구 줄. 이 AS-IS의 분석 폴더(.profiles/…) 파일 트리. "이번 작업에서 바뀐 파일만"으로 좁힘'],
  [<B>아카이브</B>, '분석 도구 줄. 공통 API·SQL·RFC·JS 함수 목록과 설명'],
  [<B>AS-IS 원문 보기</B>, '오른쪽 상세. 그 파일 원문'],
  [<B>모두 선택</B>, '목록 위. 보이는 파일을 한 번에 체크·해제 (경로 필터와 함께 쓰면 폴더 단위 선택)'],
  [<B>조각</B>, '목록 필터. include로만 쓰이는 JSP 조각. 그것을 쓰는 화면과 함께 읽히므로 보통은 따로 돌리지 않습니다'],
  [<B>하네스 실행</B>, '설정. 분석에 쓸 명령(Claude Code·테스트 등), 동시 실행 수, 제한 시간'],
  [<B>하네스·프롬프트 기본값으로</B>, '설정 → 프롬프트 템플릿. 바꾼 프롬프트를 처음 상태로 (콘솔을 업데이트한 뒤 새 프롬프트를 쓰려면 누름)'],
  [<Badge component="span" variant="filled" radius="xl" size="md">말풍선</Badge>, '오른쪽 아래. 사용법을 물어볼 수 있습니다. 창의 위·왼쪽 가장자리나 왼쪽 위 모서리를 끌어 크기를 바꾸고, 모서리를 두 번 누르면 원래 크기로'],
];

/** 설명서 본문 — 항상 1번 탭 "처음 한 번"부터 연다 */
export function ManualBody() {
  return (
    <Tabs defaultValue="setup">
      <Tabs.List mb="md">
        <Tabs.Tab value="setup">1. 처음 한 번</Tabs.Tab>
        <Tabs.Tab value="analyze" color="violet">2. 파일별 분석</Tabs.Tab>
        <Tabs.Tab value="handoff" color="teal">3. 구현 넘기기</Tabs.Tab>
        <Tabs.Tab value="etc" color="gray">그 밖의 버튼</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="setup">
        <Text size="sm" mb="md">이 콘솔은 AS-IS를 분석하는 데까지만 합니다. 분석 노트를 받은 LLM이 TO-BE를 구현합니다. 아래는 프로젝트마다 한 번 하는 준비입니다.</Text>
        <Steps steps={SETUP} color="gray" />
      </Tabs.Panel>
      <Tabs.Panel value="analyze">
        <Text size="sm" mb="md">파일을 include → 서버 호출 → SQL/RFC까지 따라가 분석 노트를 씁니다. 코드는 쓰지 않고, 노트는 이 콘솔 안 <code>.profiles/&lt;AS-IS 폴더 이름&gt;/</code> 에 쌓입니다. 같은 AS-IS를 다시 열면 지난 분석이 그대로 보입니다.</Text>
        <Steps steps={ANALYZE} color="violet" />
        <Alert color="violet" variant="light" p="xs" mt="md">사람이 판단할 곳은 노트 확인(4)과 승인(5)입니다. 승인 전에는 다음 분석도 기존 프로필로 합니다.</Alert>
      </Tabs.Panel>
      <Tabs.Panel value="handoff">
        <Text size="sm" mb="md">분석이 끝난 파일의 노트를 구현할 LLM에게 넘깁니다.</Text>
        <Steps steps={HANDOFF} color="teal" />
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
