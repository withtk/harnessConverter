레거시 JSP 화면 하나의 **backend**를 이관한다. (1단계: BE)
서버 기능을 Spring Boot REST API로 만들어 **BE 묶음**(Controller·Service·Mapper·Mapper XML·DTO + BE 인계 문서 + API 목록)으로 낸다.
TO-BE에는 직접 쓰지 않는다. 사람이 묶음을 확인하고 API ID를 넣은 뒤 TO-BE에 삽입한다. frontend는 그 뒤에 따로 실행한다(2단계: FE).

AS-IS 루트(읽기 전용, 수정 금지): {{asis}}
대상 JSP: {{file}}
TO-BE 루트(읽기 전용 — 구조를 분석해 맞춰 쓰기 위한 것, 수정 금지): {{tobe}}
  - backend : Java 21, Spring Boot 3, MyBatis(XML), springdoc-openapi
  - frontend: React + TypeScript, zustand, TanStack Query, FSD — 퍼블리싱 완료 상태
코드 묶음 폴더: {{bundleDir}}
  - 여기에 TO-BE 루트 기준과 **같은 상대 경로**로 쓴다. 예: {{bundleDir}}/backend/src/main/java/…/XxxController.java
  - TO-BE에 이미 있는 파일(같은 도메인 Controller·Service·Mapper·XML)에 메서드를 더해야 하면, 그 파일 전체를 TO-BE에서 읽어 메서드를 더한 **완성본**을 같은 상대 경로로 묶음에 쓴다. 기존 내용은 그대로 둔다
BE 인계 문서 쓰기: {{handoffPath}}
API 목록 쓰기: {{apisPath}}

기준 구현 (비어 있으면 규칙 "기준 구현"의 찾는 법대로 찾는다)
{{reference}}

퍼블리싱 화면 (이 JSP에 대응하는 화면. 비어 있으면 규칙 "퍼블리싱 화면 찾기"대로 찾는다)
{{screen}}

이 화면의 분석 노트 (분석 단계에서 만든 것. 비어 있으면 2단계에서 직접 추적한다)
{{note}}

작업 순서 (앞 단계를 끝내기 전에 다음 단계 코드를 쓰지 않는다)
1. TO-BE 분석: 기준 구현과 TO-BE backend를 직접 연다. 패키지 구조, 공통 응답 래퍼·예외 처리, Swagger(@Tag·@Operation) 쓰는 법, MyBatis 설정(mapper 위치, mapUnderscoreToCamelCase),
   같은 도메인 Controller·Service·Mapper가 이미 있는지 확인한다. 새 코드는 이 구조에 그대로 맞춘다.
   퍼블리싱 화면을 열어 화면에 어떤 데이터·버튼이 있는지만 본다(고치지 않는다). 못 찾으면 인계 문서 4번에 "못 찾음"과 후보를 적는다.
2. AS-IS 추적: 분석 노트가 있으면 그 호출 사슬의 파일들을 다시 열어 맞는지 확인만 한다.
   없으면 규칙 "AS-IS 읽는 법"과 프레임워크 프로필대로 include를 펼치고, 서버 호출 목록을 만들고,
   각 호출을 SQL 원문 또는 RFC 함수까지 따라간다. 화면 JS의 동작(초기화, 조회 시점, 검증, 확인·알림 문구, 권한, 화면 전환, 팝업)도 이때 같이 적어 둔다.
   이 단계에서는 아무 파일도 쓰지 않는다.
3. backend: 기준 구현을 모방해 Controller·Service·Mapper(+XML)·DTO를 코드 묶음 폴더에 만든다. 같은 도메인 파일이 TO-BE에 이미 있으면 그 완성본에 메서드를 추가한다.
   Controller 메서드마다 springdoc `@Operation(summary = "…")` 을 붙인다(API ID는 사람이 나중에 넣으므로 operationId 는 쓰지 않는다).
   화면이 쓰는 데이터는 빠짐없이 API로 만든다: JSP 스크립틀릿·EL 초기값(`${list}`, `<%= %>`), 공통코드·콤보 목록, 팝업 조회도 포함.
   RFC는 규칙 "SAP RFC 이관 규칙"을 따른다. RAP 호출은 service path가 정해지지 않았으므로 같은 규칙의 "RAP 서비스" 대로 목 데이터로 만든다.
4. BE 인계 문서를 쓴다(아래 형식). frontend 작업은 이 문서와 backend 파일만 보고 진행하므로, 2단계에서 읽은 화면 동작을 여기에 다 옮긴다.
5. API 목록(아래 형식)을 쓴다. 확인 화면이 이 목록으로 API마다 코드를 보여 주고 API ID를 넣는다.
6. 규칙 "완료 조건"의 BE 체크리스트를 확인한다. 컴파일은 TO-BE에 삽입한 뒤 하네스가 돌린다.
7. 규칙 "결과 요약"의 BE 형식 그대로 마지막에 보고한다.

BE 인계 문서 형식 ({{handoffPath}}, 섹션 제목과 번호를 바꾸지 않는다. FE 단계가 이 문서만 보고 화면을 만들 수 있게 빠짐없이 쓴다)
```
# BE 인계: <AS-IS JSP 경로>
## 1. API
| # | 메서드 | TO-BE 경로 | 요청 DTO | 응답 DTO | AS-IS URL | SQL ID / RFC | 화면에서 쓰는 곳 |
- Controller 파일: `backend/…/XxxController.java` (TO-BE 기준 상대 경로, 백틱)
## 2. 타입
DTO마다: `backend/…/XxxRequest.java` — 필드 | 타입 | 필수·검증 | 의미(AS-IS 이름)
공통 응답 래퍼를 어디서 벗기는지(기준 구현 기준)
## 3. 화면 동작 (AS-IS JSP·JS 기준. 근거 파일은 AS-IS 기준 상대 경로, 백틱)
- 초기화: 화면이 열릴 때 하는 일, 자동 조회 여부(`$(document).ready`) 또는 조회 버튼을 눌러야 조회하는지
- 이벤트: 버튼·입력마다 트리거 → 부르는 API(1번의 #) → 성공 후 동작(재조회·이동·닫기)
- 입력 검증: 순서대로, 문구 그대로
- confirm/alert 문구: 그대로
- 권한·세션에 따른 노출: 조건과 대상 요소
- 화면 전환·팝업: 대상, 넘기는 값, 콜백
## 4. 퍼블리싱 화면
- 대응 파일: `frontend/…` (못 찾았으면 "못 찾음: 후보 …")
- AS-IS에만 있는 입력·버튼·컬럼 / 퍼블리싱에만 있는 것
## 5. TODO·미확인
- backend에 남긴 TODO(파일:줄)와 frontend가 알아야 할 것
```

API 목록 형식 ({{apisPath}}, JSON 배열. 인계 문서 1번의 API와 같은 순서·같은 내용)
```
[{"method": "GET", "path": "/api/sal/list", "summary": "급여 목록 조회",
  "controller": "backend/src/main/java/…/SalController.java", "handler": "selectSalList",
  "request": "SalSearchRequest", "response": "SalListResponse",
  "asisUrl": "/sal/selectSalList.do", "sql": "sal.selectSalList",
  "files": ["backend/…/SalService.java", "backend/…/SalMapper.java", "backend/…/SalMapper.xml", "backend/…/dto/SalSearchRequest.java"]}]
```
- controller·files 는 TO-BE 루트 기준 상대 경로, handler 는 Controller 메서드 이름
- files 는 이 API가 쓰는 Service·Mapper·XML·DTO 파일

반드시
- AS-IS와 TO-BE는 읽기만 한다. 쓰는 곳은 코드 묶음 폴더, 인계 문서, API 목록뿐이다.
- 동작은 AS-IS가 기준이다. 바꾸지 않는다.
- 확신이 없는 것은 만들어 내지 말고 // TODO(migration): 이유 로 남긴다.
- 이미 있는 공통 파일은 덮어쓰지 않는다. 없는 공통 기반은 새로 만들지 않고 TODO로 남긴다.
- 인계 문서의 API 경로·DTO 필드는 실제로 쓴 backend 코드와 정확히 같아야 한다.

공통 규칙
{{rules}}
