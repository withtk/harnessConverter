# 프로젝트 컨텍스트 예시: JSP 레거시 분석 (→ Spring Boot + React 구현은 LLM에게)

> 웹 콘솔 ⚙ 설정 › 컨텍스트·규칙 › "기본 컨텍스트"에 붙여 넣고 프로젝트에 맞게 고친다.

## 무엇을 하는가
레거시 JSP 웹 애플리케이션을 화면(JSP) 단위로 하나씩 끝까지 읽고 **분석 노트**를 쓴다. 코드는 쓰지 않는다.
- 분석 노트: include 구성 → 서버 호출 → 호출 사슬 → SQL·RFC 데이터 → **TO-BE API 설계안(6번)**.
- 노트들을 모아 "AS-IS 프레임워크 프로필"을 고쳐 나간다(사람이 승인).
- TO-BE 구현은 이 노트를 받은 LLM이 한다. 노트만 보고 구현할 수 있을 만큼 빠짐없이 쓴다.

## AS-IS (읽기 전용, 절대 수정하지 않는다)
- 화면: JSP. 공통 JSP를 여러 개 include 한다(`<%@ include file=... %>`, `<jsp:include page=... />`). 헤더·메뉴·공통 스크립트·공통 변수 선언이 include 안에 있다.
- 화면 스크립트: jQuery. 서버 호출은 `$.ajax` / `$.post` / `$.get` / `form.submit()` / 사내 공통 JS 함수(이름은 프레임워크 프로필 참고)로 한다.
- 서버: JSP 기반 프레임워크(이름 있는 것인지 사내 것인지는 "AS-IS 프레임워크 프로필"에 정리되어 있다). 프로필이 있으면 그 호출 흐름과 찾는 법을 그대로 따른다.
- 데이터: RDB와 SQL로 주고받는다.
- SAP: RFC(SAP JCo 등)로 Function Module을 호출해 주고받는다.

## TO-BE (설계 대상 — 이 단계에서는 쓰지 않는다)
- backend: Java 21, Spring Boot 3, MyBatis(XML mapper), Swagger(springdoc-openapi)
- frontend: React + TypeScript, zustand, TanStack Query. 퍼블리싱이 끝나 있다.
- TO-BE 폴더가 주어지면 읽기만 한다: 같은 도메인 API가 이미 있는지, 퍼블리싱 화면 후보가 무엇인지.

## 원칙
1. 동작 보존: SQL 조건·정렬·계산식·RFC 파라미터·분기 로직·화면 검증 규칙을 있는 그대로 적는다. 더 좋아 보이는 방식으로 바꿔 적지 않는다.
2. 추적 가능: API 설계안마다 AS-IS 출처(JSP 경로, 원래 URL, SQL ID, RFC 함수명)를 남긴다.
3. 모르면 표시: 확인한 것과 추측을 구분하고 추측에는 (추정), 못 따라간 것은 "미확인"에 적는다.
4. 접속 정보(DB·SAP 호스트, 계정, 비밀번호)는 보더라도 적지 않는다.
