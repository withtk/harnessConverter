import { Stack, Text } from '@mantine/core';
import { CheckField, TextAreaField } from '@/components';
import { useConfigField } from '../config/configStore';

const CONTEXT_PLACEHOLDER = `예)
- 레거시: Spring MVC 3.2 + iBatis 2, JSP + JSTL, Tiles 레이아웃
- 공통 레이아웃: /WEB-INF/layout/*.jsp (분석 대상 아님)
- 로그인 정보: session 'loginUser' (UserVO)
- 업무 도메인: 쇼핑몰 주문·회원·게시판`;

const RULES_PLACEHOLDER = `예)
- API 경로는 /api/<도메인>/… 로 설계한다
- 응답은 ApiResponse<T>로 감싼다고 가정한다
- 날짜는 ISO-8601 문자열`;

/** 설정 › 컨텍스트·규칙: 자주 바꾸지 않는 입력 */
export function ContextSettings() {
  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        모든 분석 실행에 공통으로 들어가는 값입니다.
      </Text>
      <TextAreaField label="기본 컨텍스트 (프로젝트 배경)" help="context" rows={6} placeholder={CONTEXT_PLACEHOLDER} {...useConfigField('context')} />
      <TextAreaField label="공통 규칙 (분석·API 설계에 덧붙일 규칙)" help="rules" rows={4} placeholder={RULES_PLACEHOLDER} {...useConfigField('rules')} />
      <CheckField label="실행마다 전체 구조 프로필 포함" help="useProfile" {...useConfigField('useProfile')} />
    </Stack>
  );
}
