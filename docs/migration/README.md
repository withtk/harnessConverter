# 레거시 분석 문서 — 전공정(Vert.x) · 후공정(JSP) (→ Spring Boot + React 구현은 LLM에게)

하네스로 AS-IS를 파일 단위로 **분석**할 때 쓰는 문서 묶음. 프롬프트와 규칙은 종류마다 폴더가 따로다(`prompts/전공정/`, `prompts/후공정/`, `rules/공통/`, `rules/전공정/`, `rules/후공정/`). 이 콘솔은 분석까지만 한다: 분석 노트(특히 6번 "TO-BE 설계안")와 전체 구조 프로필을 만들고, TO-BE 코드는 쓰지 않는다. 구현은 노트를 받은 LLM의 재량이다.

- **AS-IS 전공정**: Vert.x 백엔드, 레포 여러 개(레포 하나씩 분석), 라우트·EventBus 진입점, RDB(SQL)
- **AS-IS 후공정**: JSP 기반 프레임워크(종류 미확정), jQuery, 공통 JSP 다중 include, RDB(SQL), SAP RFC
- **TO-BE (설계 대상)**: Java 21, Spring Boot 3, MyBatis, Swagger(springdoc) / React, zustand, TanStack Query. 퍼블리싱 완료

## 문서 구성

| 파일 | 내용 | 하네스에서 쓰이는 곳 |
|---|---|---|
| `context.md` | 프로젝트 배경과 원칙 예시 | 설정 › 기본 컨텍스트에 붙여 넣음 (`{{context}}`) |
| `rules/공통/20-backend.md` | API 설계 규칙: API 나누기·DTO·Service 경계·MyBatis 변환·Swagger (노트 TO-BE 설계안, 구현 LLM 참고) | 규칙 폴더 (`{{rules}}`, 실행마다 자동, 두 종류 모두) |
| `rules/공통/50-sap-rfc.md` | RFC 찾는 법, TO-BE 구현 방향, RAP 목 데이터, DB와 섞일 때 순서 | ↑ |
| `rules/전공정/40-vertx-tracing.md` | 라우트·하위 라우터·EventBus 수신 → 핸들러 → EventBus 홉 → SQL/외부 연동 추적 순서 | 규칙 폴더 (전공정만) |
| `rules/전공정/25-api-contract.md` | 기존 API 계약(경로·JSON·상태 코드) 보존, 비동기 → 동기 순서 보존 | ↑ |
| `rules/후공정/20-backend-screen.md` | 화면이 쓰던 데이터(EL·스크립틀릿 값)를 API로 빠짐없이 | 규칙 폴더 (후공정만) |
| `rules/후공정/15-screen-find.md` | 퍼블리싱 화면 후보 찾는 법(노트 6번), 1:1이 아닐 때 | 규칙 폴더 (`{{rules}}`, 실행마다 자동) |
| `rules/후공정/40-asis-tracing.md` | include 펼치기 → 서버 호출 목록 → SQL/RFC 추적 순서 | ↑ |
| `prompts/<종류>/analyze.md` | 전체 구조 분석 지시 (섹션 1~7 유지, 전공정은 8. 진입점 파일 — 정규식·이름으로 찾은 컨트롤러에 더해져 파일 목록이 된다) → 프로필 초안 | 프롬프트 템플릿 › 그 종류 탭 › 전체 구조 분석 |
| `prompts/전공정/learn-file.md` | 소스 하나의 진입점을 끝까지 읽고 분석 노트(섹션 1~9)를 쓴다 | 프롬프트 템플릿 › 전공정 › 파일별 |
| `prompts/후공정/learn-file.md` | JSP 하나를 끝까지 읽고 분석 노트(섹션 1~8)를 쓴다 | 프롬프트 템플릿 › 후공정 › 파일별 |
| `prompts/<종류>/learn-merge.md` | 라운드 노트를 합쳐 프로필 개정안 + 분석 요약을 쓴다 | 프롬프트 템플릿 › 그 종류 탭 › 종합 |

분석 라운드, 분석 기록, 문서 팝업의 설계는 [`../harness/learning-mode.md`](../harness/learning-mode.md).

규칙 문서끼리는 파일 번호가 아니라 제목("AS-IS 읽는 법", "SAP RFC 이관 규칙" 등)으로 서로를 부른다. 하네스가 규칙을 `## 규칙 파일: <이름>` 으로 이어 붙이기 때문이다.

## 치환자

| 치환자 | 쓰는 프롬프트 | 값 | 예 |
|---|---|---|---|
| `{{notePath}}` | learn-file | 이번 JSP의 분석 노트를 쓸 경로 (JSP 하나 = 폴더 하나, 라운드마다 파일 하나) | `.profiles/후공정/<AS-IS 폴더 이름>/screens/web/view/sal/salList.jsp/note-r2.md` (전공정은 `notes/<소스 경로>/`) |
| `{{notes}}` `{{proposedPath}}` `{{summaryPath}}` | learn-merge | 이번 라운드 노트 경로 목록, 프로필 개정안 경로, 분석 요약 경로 | `rounds/r2/profile.proposed.md` |
| `{{profilePath}}` | analyze, learn-merge | 프로필(분석) / 라운드 시작 때 프로필 사본(종합) | — |
| `{{tobe}}` | learn-file | 참고용 TO-BE 루트(읽기만, 비면 건너뜀) | `/work/new-shop` |

## 분석 노트 6번: 구현할 LLM에게 넘기는 것

- API 목록: `| # | HTTP | 경로(안) | 기능 | 요청 DTO | 응답 DTO | AS-IS 출처(URL·SQL ID·RFC) |` — 서버 호출과 서버가 화면에 심던 값까지 빠짐없이
- DTO 필드표, API별 처리(입력 검증 문구, 트랜잭션 묶음, DB·RFC 순서, 세션 값)
- backend 파일(안), 퍼블리싱 화면 후보(TO-BE가 있을 때)

구현할 때는 이 노트 + 전체 구조 프로필 + `rules/공통/20-backend.md`·`rules/공통/50-sap-rfc.md`를 LLM에게 넘긴다. 클래스 모양·기존 TO-BE에 합치는 법·검증은 그 LLM이 정한다.

## 진행 순서

전체를 한 번에 돌리지 않는다. **몇 개만 분석 → 사람이 확인·승인 → 프로필이 좋아짐**을 몇 라운드 반복한다.

1. **전체 구조 분석 (라운드 0, 분석 도구 줄)** — `prompts/<종류>/analyze.md` 로 프로필 초안 → 콘솔 `.profiles/<종류>/<AS-IS 폴더 이름>/<이름>-profile.md` (AS-IS별 저장).
2. **JSP 분석 라운드 (여러 번)** — JSP 3~5개 선택 → 파일별 분석 노트 + 프로필 개정안 + 분석 요약.
   - 라운드 1: 단순 조회 1, 저장 포함 1, RFC 포함 1
   - 라운드 2~: 분석 요약의 "다음 라운드 추천"(아직 안 본 유형: 팝업, 파일 업로드, 엑셀, 복합 저장, 권한별 화면 …)
   - 매 라운드 "분석 기록"에서 요약·노트·프로필 변경을 보고 승인/고쳐서 승인/버리기. 규칙 문서 제안은 사람이 규칙 파일에 반영한다.
   - 새 라운드에서 "프로필과 다른 점"이 거의 안 나오면 나머지 JSP는 더 큰 묶음으로 분석한다.
3. **구현 (이 콘솔 밖)** — 분석 노트를 구현할 LLM에게 넘긴다. 구현하다 노트에 빠진 것이 나오면 그 유형을 다음 분석 라운드에 넣는다.

## 실행할 때 주의

- **대상 파일**: 공통 include JSP(헤더·메뉴·공통 스크립트)는 대상에서 뺀다(목록의 "조각" 필터). 그것을 쓰는 화면을 분석할 때 함께 읽힌다.
- **동시 실행**: 분석은 JSP마다 다른 노트에 쓰므로 서로 덮어쓰지 않는다. 로컬 LLM이 GPU 하나면 1이 낫다.
- **허용 도구**: Claude Code 프리셋은 `Read,Glob,Grep,Write` 만 허용한다. 실행 후 AS-IS 파일이 바뀌었으면 그 태스크는 실패.
- **크기**: 문서 길이로 실패시키지 않는다(내용이 맞으면 길어도 된다). 실행 로그에 프롬프트 글자 수·대략의 토큰 수를 남기고, 로컬·프록시 LLM일 때만 컨텍스트가 모자랄 수 있다고 경고한다.

## 결정·가정 (바뀌면 해당 문서를 고친다)

| 항목 | 현재 가정 | 고칠 곳 |
|---|---|---|
| 이 콘솔의 범위 | AS-IS 분석까지. TO-BE 코드는 쓰지 않고 구현은 LLM 재량 | 이 README, `context.md` |
| 작업 단위 | JSP 1개 = 분석 노트 1개(라운드마다) | `prompts/<종류>/learn-file.md` |
| SQL | 원문 유지, DB 방언 유지, iBatis 문법만 MyBatis로 (설계안·구현 참고) | `rules/공통/20-backend.md` |
| RFC | 공통 클라이언트 사용, 없으면 인터페이스 + TODO. 호출 순서 유지 | `rules/공통/50-sap-rfc.md` |
| RAP | service path 미정 → 목으로 만들 API를 노트 6번에 `RFC명 (RAP 목)`으로 표시 | `rules/공통/50-sap-rfc.md` |
