import { Stack, Text } from '@mantine/core';
import { CheckField, TextAreaField } from '@/components';
import { useConfigField } from '../config/configStore';
import { useKindTab } from './KindTabs';

const CONTEXT_PLACEHOLDER = {
  pre: `예)
- 레거시: Vert.x 3.9 + iBatis 2, 레포마다 서비스 하나
- 다른 레포와는 EventBus 주소 order.* 로 주고받음
- 인증: 공통 핸들러가 토큰을 풀어 RoutingContext 에 사용자 넣음
- 업무 도메인: 주문·출하`,
  post: `예)
- 레거시: Spring MVC 3.2 + iBatis 2, JSP + JSTL, Tiles 레이아웃
- 공통 레이아웃: /WEB-INF/layout/*.jsp (분석 대상 아님)
- 로그인 정보: session 'loginUser' (UserVO)
- 업무 도메인: 쇼핑몰 주문·회원·게시판`,
} as const;

const RULES_PLACEHOLDER = `예)
- API 경로는 /api/<도메인>/… 로 설계한다
- 응답은 ApiResponse<T>로 감싼다고 가정한다
- 날짜는 ISO-8601 문자열`;

/** 설정 › 컨텍스트·규칙: 자주 바꾸지 않는 입력. 전공정·후공정 따로 */
export function ContextSettings() {
  const { kind, tabs, field } = useKindTab();
  return (
    <Stack gap="sm">
      {tabs}
      <Text size="xs" c="dimmed">
        이 종류의 모든 분석 실행에 들어가는 값입니다.
      </Text>
      <TextAreaField label="기본 컨텍스트 (프로젝트 배경)" help="context" rows={6} placeholder={CONTEXT_PLACEHOLDER[kind]} {...field('context')} />
      <TextAreaField label="덧붙일 규칙 (분석·API 설계에 더할 규칙)" help="rules" rows={4} placeholder={RULES_PLACEHOLDER} {...field('rules')} />
      <CheckField label="실행마다 전체 구조 프로필 포함" help="useProfile" {...useConfigField('useProfile')} />
    </Stack>
  );
}
