# 프로젝트 컨텍스트: JSP 레거시 → Spring Boot + React 이관

## 무엇을 하는가
레거시 JSP 웹 애플리케이션을 화면(JSP) 단위로 하나씩 옮긴다.
작업 1회 = JSP 1개의 한 단계. 단계는 둘이고 따로 실행한다.
- **BE**: 그 JSP의 서버 기능(조회·저장·RFC 호출)을 Spring Boot REST API로 만들고, frontend에 넘길 **BE 인계 문서**(API·타입·화면 동작)를 쓴다.
- 사람이 backend와 인계 문서를 확인한다(고칠 것은 고친다).
- **FE**: **이미 퍼블리싱된 React 화면**을 찾아 그 위에 업무 로직(상태·검증·이벤트 처리)을 구현하고 확인된 API를 연결한다. 화면을 새로 그리지 않는다.

## AS-IS (읽기 전용, 절대 수정하지 않는다)
- 화면: JSP. 공통 JSP를 여러 개 include 한다(`<%@ include file=... %>`, `<jsp:include page=... />`). 헤더·메뉴·공통 스크립트·공통 변수 선언이 include 안에 있다.
- 화면 스크립트: jQuery. 서버 호출은 `$.ajax` / `$.post` / `$.get` / `form.submit()` / 사내 공통 JS 함수(이름은 프레임워크 프로필 참고)로 한다.
- 서버: JSP 기반 프레임워크(이름 있는 것인지 사내 것인지는 "AS-IS 프레임워크 프로필"에 정리되어 있다). 프로필이 있으면 그 호출 흐름과 찾는 법을 그대로 따른다.
- 데이터: RDB와 SQL로 주고받는다.
- SAP: RFC(SAP JCo 등)로 Function Module을 호출해 주고받는다.

## TO-BE (작업 위치)
- backend: Java 21, Spring Boot 3, MyBatis(XML mapper), Swagger(springdoc-openapi)
- frontend: React + TypeScript, zustand(클라이언트 상태), TanStack Query(서버 상태), FSD(Feature-Sliced Design) 폴더 구조
- backend 안에 **완성된 기준 Controller**가 있다. 패키지 구조·클래스 모양·어노테이션·응답 형식·예외 처리·Swagger 표기·Mapper XML 작성법은 **기준 구현을 최대한 그대로 모방**한다. 규칙 문서와 기준 구현이 다르면 기준 구현이 우선한다.
- frontend는 **퍼블리싱이 끝나 있다**(마크업·스타일·레이아웃·더미 데이터). 마크업 구조와 className은 그대로 두고, 더미 데이터를 API 데이터로 바꾸고 이벤트·검증·상태를 붙인다.
- JSP ↔ 퍼블리싱 화면 대응은 작업 지시의 "퍼블리싱 화면" 항목을 따르고, 비어 있으면 규칙 "퍼블리싱 화면 찾기"로 찾는다. 못 찾으면 화면을 새로 만들지 않고 멈춰서 보고한다.
- frontend에 로직·API까지 완성된 페이지가 있으면 그것도 기준 구현처럼 모방한다.

## 원칙
1. 동작 보존: SQL 조건·정렬·계산식·RFC 파라미터·분기 로직·화면 검증 규칙을 바꾸지 않는다. 더 좋아 보이는 방식으로 "개선"하지 않는다.
   화면의 생김새는 퍼블리싱이 기준이고, 화면의 동작은 AS-IS JSP가 기준이다.
2. 추적 가능: 만든 API 메서드·페이지에 AS-IS 출처(JSP 경로, 원래 URL, SQL ID, RFC 함수명)를 주석으로 남긴다.
3. 모르면 멈추고 표시: 확신이 없는 부분은 지어내지 말고 `// TODO(migration): 이유` 로 남긴다.
4. 공통은 한 번만: TO-BE에 이미 있는 공통 클래스·설정·컴포넌트는 덮어쓰지 않고 쓴다. 없는 공통 기반(DB 설정, RFC 접속, 레이아웃, API 클라이언트 등)은 화면 작업 중에 새로 만들지 않고 TODO로 남긴다.
5. API 계약 일치: backend DTO와 frontend 타입·경로·필드명은 정확히 같아야 한다. backend를 먼저 만들고(BE 단계), frontend는 확인된 backend 코드를 기준으로 만든다(FE 단계). FE 단계에서 backend를 고치지 않는다.
6. 분석은 한 번: JSP 추적은 BE 단계가 하고 결과(화면 동작 포함)를 인계 문서에 남긴다. FE 단계는 인계 문서를 기준으로 하고, 빠진 것만 AS-IS를 다시 본다.
