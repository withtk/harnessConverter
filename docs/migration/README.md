# JSP → Spring Boot + React 이관 문서

하네스로 JSP를 파일 단위 이관할 때 쓰는 문서 묶음. 프로젝트마다 달라지는 값(경로, 기준 파일, 화면 대응)은 문서에 쓰지 않고 하네스 웹 화면에서 입력으로 받는다.

- **AS-IS**: JSP 기반 프레임워크(종류 미확정), jQuery, 공통 JSP 다중 include, RDB(SQL), SAP RFC
- **TO-BE backend**: Java 21, Spring Boot 3, MyBatis, Swagger(springdoc). 완성된 기준 Controller를 모방
- **TO-BE frontend**: React, zustand, TanStack Query, FSD. **퍼블리싱 완료** → 업무 로직 구현과 API 연결만 한다

## 문서 구성

| 파일 | 내용 | 하네스에서 쓰이는 곳 |
|---|---|---|
| `context.md` | 프로젝트 배경과 원칙 | 기본 컨텍스트 (`{{context}}`) |
| `rules/10-reference.md` | 기준 구현 찾는 법, 모방할 항목, 금지 사항 | 규칙 폴더 (`{{rules}}`) |
| `rules/15-screen-find.md` | JSP ↔ 퍼블리싱 화면 정하는 법, 1:1이 아닐 때 | ↑ |
| `rules/20-backend.md` | Controller·DTO·Service·MyBatis·Swagger 규칙, iBatis 변환표 | ↑ |
| `rules/30-frontend.md` | 퍼블리싱 보존 규칙, FSD 로직 배치, Query/zustand, jQuery 대응표 | ↑ |
| `rules/40-asis-tracing.md` | include 펼치기 → 서버 호출 목록 → SQL/RFC 추적 순서 | ↑ |
| `rules/50-sap-rfc.md` | RFC 찾는 법, 이관 규칙, RAP 목 데이터, DB와 섞일 때 순서 | ↑ |
| `rules/90-done.md` | 완료 체크리스트, 결과 요약 형식 (공통·BE·FE) | ↑ |
| `prompts/analyze.md` | 전체 구조 분석 지시 (RDB·RFC·include·jQuery 반영, 섹션 1~7 유지) → 프로필 초안 | 프롬프트 템플릿 › 전체 구조 분석 |
| `prompts/tobe-pattern.md` | 기준 구현에서 "TO-BE 기준 패턴" 문서를 뽑는 1회성 지시 | TO-BE 분석 (결과는 규칙에 추가) |
| `prompts/learn-file.md` | **1. 분석** 파일별 지시: JSP 하나를 끝까지 읽고 분석 노트(섹션 1~8)를 쓴다 | 프롬프트 템플릿 › JSP 분석 — 파일별 |
| `prompts/learn-merge.md` | **1. 분석** 종합 지시: 라운드 노트를 합쳐 프로필 개정안 + 분석 요약을 쓴다 | 프롬프트 템플릿 › JSP 분석 — 종합 |
| `prompts/migrate-be.md` | **2. BE 작성** 파일별 지시: backend + BE 인계 문서(`TO-BE/.harness/screens/<JSP>/handoff.md`) | 프롬프트 템플릿 › BE 작성 |
| `prompts/migrate-fe.md` | **3. FE 작성** 파일별 지시: 인계 문서·확인된 backend를 기준으로 퍼블리싱 화면에 로직·API 연결 | 프롬프트 템플릿 › FE 작성 |

분석 → BE 작성 → FE 작성 단계, 분석 기록, 문서 팝업의 설계는 [`../harness/learning-mode.md`](../harness/learning-mode.md).

규칙 문서끼리는 파일 번호가 아니라 제목("기준 구현", "퍼블리싱 화면 찾기" 등)으로 서로를 부른다. 하네스가 규칙을 `## 규칙 파일: <이름>` 으로 이어 붙이기 때문이다.

## 웹에서 받을 입력값

문서(프롬프트)에는 자리만 잡아 두고, 값은 웹에서 BE·FE를 실행할 때 팝업으로 묻는다(기준 구현, JSP마다 퍼블리싱 화면 — 저장된 값·인계 문서·분석 노트에서 찾은 후보로 미리 채움). 비어 있으면 치환자는 빈 값이 되고, 그때는 규칙의 "찾는 법"대로 에이전트가 직접 찾는다.

| 치환자 | 쓰는 프롬프트 | 값 | 예 |
|---|---|---|---|
| `{{reference}}` | migrate-be, migrate-fe, tobe-pattern | 기준 구현 파일 목록. 역할: TO-BE 기준 경로, 한 줄에 하나 | `Controller: backend/src/main/java/com/x/order/OrderController.java` |
| `{{screen}}` | migrate-be, migrate-fe | **이번 작업 JSP 하나**에 대응하는 퍼블리싱 화면 경로(팝업·하위 화면 포함, 여러 줄 가능). 실행 팝업에서 JSP마다 묻고 저장한 값(설정 › 컨텍스트·규칙의 전체 목록)에서 작업마다 골라 넣는다 | `frontend/src/pages/order-list/ui/OrderListPage.tsx` |
| `{{note}}` | migrate-be, migrate-fe | 이번 작업 JSP의 가장 최근 분석 노트 내용(분석한 적 없으면 빈 값) | — |
| `{{handoffPath}}` | migrate-be, migrate-fe | 이번 JSP의 BE 인계 문서 경로. BE가 쓰고 FE가 읽는다 | `TO-BE/.harness/screens/web/view/sal/salList.jsp/handoff.md` |
| `{{handoff}}` | migrate-fe | BE 인계 문서 내용(사람이 확인·수정한 것) | — |
| `{{notePath}}` | learn-file | 이번 JSP의 분석 노트를 쓸 경로 (JSP 하나 = 폴더 하나, 라운드마다 파일 하나) | `.profiles/<AS-IS별>/screens/web/view/sal/salList.jsp/note-r2.md` |
| `{{notes}}` `{{proposedPath}}` `{{summaryPath}}` | learn-merge | 이번 라운드 노트 경로 목록, 프로필 개정안 경로, 분석 요약 경로 | `…/learn/rounds/r2/profile.proposed.md` |

`{{reference}}` 에 넣을 역할 (있는 것만):
- backend: Controller, Service(+Impl), Mapper, Mapper XML, 요청/응답 DTO, 공통 응답 래퍼, 공통 예외/ControllerAdvice, RFC 공통 클라이언트
- frontend: 공통 API 클라이언트, 로직까지 완성된 기준 페이지, 공통 알림·다이얼로그, 공통코드 훅

`{{screen}}` 동작:
- 전체 목록을 넣지 않고 작업 JSP에 해당하는 줄만 넣는다(컨텍스트 절약).
- 매핑이 없는 JSP는 빈 값 → 에이전트가 화면 제목으로 찾고, 찾은 대응을 결과 요약에 `| JSP | 퍼블리싱 파일 | 근거 |` 로 남긴다. BE 인계 문서 4번에 적힌 화면은 FE 실행 팝업에 후보로 미리 채워진다.

## 진행 순서

전체를 한 번에 돌리지 않는다. **몇 개만 분석 → 사람이 확인·승인 → 프로필이 좋아짐**을 몇 라운드 반복한 다음 코드를 작성한다.

1. **TO-BE 기준 패턴 뽑기 (1회)** — `prompts/tobe-pattern.md` → `TO-BE/.harness/tobe-pattern.md`. 사람이 읽고 고친 뒤 규칙에 추가한다.
2. **전체 구조 분석 (라운드 0, 1단계 도구 줄)** — `prompts/analyze.md` 로 프로필 초안 → 콘솔 `.profiles/<AS-IS 이름>-<해시>/asis-profile.md` (AS-IS별 저장, TO-BE를 바꿔도 그대로 사용).
3. **JSP 분석 라운드 (여러 번, 1. 분석 탭)** — JSP 3~5개 선택 → 파일별 분석 노트 + 프로필 개정안 + 분석 요약.
   - 라운드 1: 단순 조회 1, 저장 포함 1, RFC 포함 1
   - 라운드 2~: 분석 요약의 "다음 라운드 추천"(아직 안 본 유형: 팝업, 파일 업로드, 엑셀, 복합 저장, 권한별 화면 …)
   - 매 라운드 "분석 기록"에서 요약·노트·프로필 변경을 보고 승인/고쳐서 승인/버리기. 규칙 문서 제안은 사람이 규칙 파일에 반영한다.
   - 새 라운드에서 "프로필과 다른 점"이 거의 안 나오면 그만한다.
4. **코드 작성 (시험, 2·3 탭)** — 분석한 JSP부터 몇 개 이관. 단계별로 나눠 돌린다.
   - **2. BE 작성** → TO-BE를 읽어 구조를 맞추고, BE 묶음(Controller·Service·Mapper·XML·DTO + 인계 문서 + API 목록)을 콘솔 `.profiles/<AS-IS별>/screens/<JSP>/be/bN/`에 만든다. TO-BE에는 쓰지 않는다. 하네스가 묶음·인계 문서·API 목록을 검사한다.
   - 사람이 **묶음 확인** 팝업에서 API마다 코드를 보고 **API ID**(Swagger `operationId`)를 넣은 뒤 **TO-BE에 삽입**한다(충돌 검사·백업·되돌리기, 삽입 뒤 컴파일 등 검증 명령). BE를 다시 돌리면 새 묶음이 생기고 삽입 표시는 풀린다.
   - **3. FE 작성** → BE 묶음을 삽입한 파일만 실행된다. 인계 문서가 `{{handoff}}`로 들어간다.
   - 결과 요약의 "BE 불일치·퍼블리싱 차이·TODO·미확인"을 보고 규칙을 보강한다. BE 불일치가 있으면 BE부터 다시.
5. **코드 작성 (확대)** — 도메인 단위로 묶어 돌린다. 분석 안 된 유형이 나오면 3번으로 돌아간다.

## 실행할 때 주의

- **대상 파일**: 공통 include JSP(헤더·메뉴·공통 스크립트)와 모달로 합쳐진 팝업 JSP는 대상에서 뺀다. 공통 부분은 화면 작업마다 만들지 않는다.
- **동시 실행**: 같은 도메인 화면(같은 Controller·entities 공유)을 동시에 돌리면 같은 파일을 서로 덮어쓸 수 있다. 처음에는 1, 늘릴 때는 도메인이 다른 화면끼리만.
- **검증 명령**: 단계마다 따로. BE 예) `cd backend && ./gradlew compileJava -q`, FE 예) `cd frontend && npm run typecheck` (TO-BE 폴더 구조에 맞춘다)
- **허용 도구**: 하네스 명령에서 Bash로 허용한 빌드 도구만 에이전트가 돌릴 수 있다. Maven이면 `./mvnw` 를 허용 목록에 넣는다.
- **크기**: 문서 길이로 실패시키지 않는다(내용이 맞으면 길어도 된다). 실행 로그에 프롬프트 글자 수·대략의 토큰 수를 남기고, 로컬·프록시 LLM일 때만 컨텍스트가 모자랄 수 있다고 경고한다. 중복은 같은 내용을 한 곳에만 두는 것으로 줄인다.

## 결정·가정 (바뀌면 해당 문서를 고친다)

| 항목 | 현재 가정 | 고칠 곳 |
|---|---|---|
| 작업 단위 | JSP 1개 = 단계별 작업. BE 실행 → 사람 확인 → FE 실행. 분석은 BE가 하고 인계 문서로 넘김 | `prompts/migrate-be.md`, `prompts/migrate-fe.md` |
| 화면 | 퍼블리싱 마크업·className 불변. 차이는 UI 추가 없이 TODO | `rules/30-frontend.md` |
| SQL | 원문 유지, DB 방언 유지, iBatis 문법만 MyBatis로 | `rules/20-backend.md` |
| RFC | 공통 클라이언트 사용, 없으면 인터페이스 + TODO. 호출 순서 유지 | `rules/50-sap-rfc.md` |
| RAP | service path 미정 → RAP 클라이언트 인터페이스 + 목 구현(목 데이터). 경로가 정해지면 목 클래스만 교체 | `rules/50-sap-rfc.md` |
| 공통 기반 | DB·RFC 설정, 레이아웃, API 클라이언트는 화면 작업에서 만들지 않음 | `context.md` |
| 기준·화면 대응 | 문서에 쓰지 않고 실행 팝업 입력(`{{reference}}` `{{screen}}`)으로 받음 | 이 README |
