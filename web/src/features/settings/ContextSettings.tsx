import { Stack, Text } from '@mantine/core';
import { CheckField, TextAreaField } from '@/components';
import { useConfigField } from '../config/configStore';

const CONTEXT_PLACEHOLDER = `예)
- 레거시: Spring MVC 3.2 + iBatis 2, JSP + JSTL, Tiles 레이아웃
- 공통 레이아웃: /WEB-INF/layout/*.jsp (이관 대상 아님)
- 로그인 정보: session 'loginUser' (UserVO)
- TO-BE 공통 모듈은 backend/common, frontend/src/common 에 이미 있음
- 업무 도메인: 쇼핑몰 주문·회원·게시판`;

const RULES_PLACEHOLDER = `예)
- 응답은 ApiResponse<T>로 감싼다
- 패키지: com.example.shop.<도메인>
- 날짜는 ISO-8601 문자열`;

const REFERENCE_PLACEHOLDER = `예) 역할: 경로 (줄마다)
Controller: backend/src/main/java/com/acme/sal/SalController.java
Mapper XML: backend/src/main/resources/mapper/sal/SalMapper.xml
화면 model: frontend/src/pages/sal-list/model/useSalList.ts`;

const SCREEN_PLACEHOLDER = `예) AS-IS JSP → 퍼블리싱 화면 (줄마다)
web/view/sal/salList.jsp → frontend/src/pages/sal-list/ui/SalListPage.tsx`;

/** 설정 › 컨텍스트·규칙: 자주 바꾸지 않는 입력. 기준 구현·퍼블리싱 화면은 실행 팝업에서도 묻는다 */
export function ContextSettings() {
  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        모든 실행에 공통으로 들어가는 값입니다. 기준 구현과 퍼블리싱 화면은 BE·FE를 실행할 때 팝업에서도 묻고 여기에 저장합니다.
      </Text>
      <TextAreaField label="기본 컨텍스트 (프로젝트 배경)" help="context" rows={6} placeholder={CONTEXT_PLACEHOLDER} {...useConfigField('context')} />
      <TextAreaField label="공통 규칙 (이번 작업에 덧붙일 코딩 규칙)" help="rules" rows={4} placeholder={RULES_PLACEHOLDER} {...useConfigField('rules')} />
      <CheckField label="실행마다 전체 구조 프로필 포함" help="useProfile" {...useConfigField('useProfile')} />
      <TextAreaField label="기준 구현 (BE·FE 작성 때 모방할 TO-BE 파일)" help="reference" rows={4} placeholder={REFERENCE_PLACEHOLDER} {...useConfigField('reference')} />
      <TextAreaField label="JSP → 퍼블리싱 화면 (전체 목록)" help="screenMap" rows={5} placeholder={SCREEN_PLACEHOLDER} {...useConfigField('screenMap')} />
    </Stack>
  );
}
