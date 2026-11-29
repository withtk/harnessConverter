# Frontend 규칙 (퍼블리싱 화면에 로직·API 연결)

React + TypeScript · zustand · TanStack Query · FSD.
frontend는 **퍼블리싱이 끝나 있다.** 이번 작업은 화면을 만드는 것이 아니라, 퍼블리싱 화면(규칙 "퍼블리싱 화면 찾기"로 정한 파일)에
AS-IS JSP의 동작(조회·저장·검증·화면 전환)을 구현하고 backend API를 연결하는 것이다.
로직까지 완성된 기준 페이지가 있으면 그 훅·스토어·파일 배치를 그대로 따른다.
FE 단계는 BE 단계가 끝나고 사람이 확인한 뒤 실행한다. 작업 지시의 **BE 인계 문서**(API·타입·화면 동작)가 출발점이고, backend 코드는 읽기만 한다.

## 퍼블리싱 보존 (가장 중요)
- 마크업 구조, 태그, className, 스타일, 레이아웃, 문구, 아이콘을 바꾸지 않는다. 요소를 지우거나 순서를 바꾸지 않는다.
- 하는 일은 이것뿐: 더미 데이터 → 쿼리 데이터, `value`/`onChange`/`onClick` 등 바인딩 추가, 조건부 렌더링(로딩·빈 목록·권한별 버튼 숨김) 추가, 컴포넌트 props 연결.
- 조건부 렌더링을 넣을 때도 퍼블리싱에 있는 요소를 감싸기만 한다. 새 요소가 꼭 필요하면(로딩 표시 등) 퍼블리싱에 이미 있는 공통 컴포넌트만 쓴다.
- 퍼블리싱에 이미 있는 상태(`useState` 더미, 탭 전환 등)는 살리고, 필요한 곳만 바꾼다.
- 차이는 지어내서 메우지 않는다:
  - AS-IS에 있는데 퍼블리싱에 없는 입력·버튼·컬럼 → UI를 추가하지 않는다. 로직은 가능한 범위만 만들고 `// TODO(migration): 퍼블리싱에 없음 — <항목>` + 결과 요약의 "퍼블리싱 차이"에 적는다.
  - 퍼블리싱에 있는데 AS-IS에 없는 것 → 손대지 않고 TODO + 결과 요약에 적는다.
- 큰 퍼블리싱 컴포넌트를 쪼개거나 다른 폴더로 옮기지 않는다. 로직은 아래처럼 **훅·스토어로 빼서** 컴포넌트에서 불러 쓴다.

## 로직을 어디에 두나 (FSD)
의존 방향은 위→아래만: `app → pages → widgets → features → entities → shared`. 같은 레이어 슬라이스끼리 import 하지 않고, 슬라이스 밖에는 `index.ts` 로만 노출한다.
퍼블리싱 파일이 놓인 위치는 그대로 두고, 새로 만드는 로직 파일만 아래 위치에 둔다.

| 로직 | 위치 | 예 |
|---|---|---|
| 업무 타입(backend DTO와 1:1), 조회 요청 함수, query 훅, 쿼리 키 | `entities/<도메인>/api/`, `entities/<도메인>/model/types.ts` | `entities/sal/api/useSalListQuery.ts` |
| 사용자 동작(저장·삭제·승인·RFC 전송·엑셀) mutation 훅 + 검증 | `features/<동작>/model/` | `features/sal-save/model/useSalSave.ts` |
| 그 화면에서만 쓰는 상태(검색 조건, 선택 행, 모달 열림)와 이벤트 묶음 | `pages/<화면>/model/` (`useXxxPage.ts`, zustand 스토어) | `pages/sal-list/model/useSalListPage.ts` |
| 공통 JS 함수 대응(날짜·숫자 포맷, 공통코드) | 기존 `shared/lib` 먼저 찾아 쓰고, 없으면 TODO | — |

- 페이지 컴포넌트는 `const page = useXxxPage()` 처럼 화면 훅 하나를 불러 바인딩만 한다. 컴포넌트 안에 긴 로직을 쓰지 않는다.
- 위치가 애매하면 `pages/<화면>/model/` 에 둔다(두 화면 이상이 쓸 때 올린다).

## 서버 상태 = TanStack Query
- 서버 데이터는 전부 TanStack Query로 다룬다. zustand나 `useState` 에 복사해 두지 않는다.
- 쿼리 키는 도메인별 팩토리 한 곳에서 만든다:
  ```ts
  export const salKeys = {
    all: ['sal'] as const,
    list: (p: SalListParams) => [...salKeys.all, 'list', p] as const,
    detail: (id: string) => [...salKeys.all, 'detail', id] as const,
  };
  ```
- 저장·삭제는 `useMutation`. 성공 시 관련 키를 `invalidateQueries` 한다(AS-IS의 저장 후 재조회와 같은 효과). 성공·실패 메시지는 AS-IS 문구.
- AS-IS가 "조회 버튼을 눌러야" 조회했다면 자동 조회하지 않는다: 입력 중인 조건과 확정된 조건을 나누고, 조회 버튼에서 확정 → 그 값으로 쿼리(`enabled` 로 첫 조회 제어).
- AS-IS가 화면 열릴 때 바로 조회했다면(`$(document).ready` 에서 조회) 그대로 자동 조회.
- 요청은 `shared/api` 공통 클라이언트만 쓴다. 화면에서 `fetch`/`axios` 를 직접 부르지 않는다.

## 클라이언트 상태 = zustand
- 여러 컴포넌트가 함께 쓰는 화면 상태만 zustand. 한 컴포넌트 안에서 끝나는 상태는 `useState`.
- 로그인 사용자·권한 같은 전역 상태는 기존 스토어를 쓴다. 새로 만들지 않는다.
- 페이지를 떠나면 초기화되어야 하는 상태는 언마운트 시 reset 한다(JSP는 화면 이동 시 상태가 사라졌다).

## jQuery 동작 → React 로직
| AS-IS (JSP·jQuery) | TO-BE |
|---|---|
| `$(document).ready` 초기 조회·초기값 세팅 | query 훅 / 화면 훅 초기 상태 |
| `$('#x').val()` 읽기·쓰기 | 퍼블리싱 입력에 `value`/`onChange` 바인딩 |
| `.show()` `.hide()` `.prop('disabled')` | 상태 기반 조건부 렌더링 / `disabled` props |
| `$.ajax` / 공통 ajax 함수 | entities query 훅 / features mutation 훅 |
| 그리드 `html()` 문자열 조립, `<c:forEach>` | 퍼블리싱 목록·그리드에 쿼리 데이터 `map` 연결 |
| JSP 스크립틀릿·EL 초기값(`${list}`, `<%= %>`) | 그 값을 주는 조회 API를 backend에 만들고 쿼리로 받는다 |
| `fnSave()` 앞의 입력 검증 | mutation 호출 전 검증 함수. 같은 순서·같은 문구 |
| `confirm()` / `alert()` | 기존 공통 다이얼로그·알림. 문구는 AS-IS 그대로 |
| `form.submit()` 후 이동, `location.href` | mutation 성공 후 `navigate` |
| `window.open` 팝업 + `opener.fnCallback()` | 퍼블리싱의 모달에 props/콜백으로 연결. 퍼블리싱에 없으면 TODO |
| 권한·세션 값에 따른 버튼 노출(`<c:if test="${...}">`) | 로그인 사용자 스토어 값으로 조건부 렌더링 |

## 타입·API 계약
- `entities/<도메인>/model/types.ts` 는 backend DTO와 필드명·타입을 1:1로 맞춘다. 인계 문서가 아니라 실제 DTO 파일을 열어 확인한다.
- 인계 문서와 backend 코드가 다르면 backend 코드를 따른다. API가 모자라거나 맞지 않으면 backend를 고치지 말고 TODO + 결과 요약 "BE 불일치"에 적는다.
- 퍼블리싱 더미 데이터의 필드명이 DTO와 다르면, 컴포넌트 바인딩을 DTO 필드명으로 바꾼다(마크업은 그대로). DTO를 더미에 맞추지 않는다.
- API 경로 문자열은 backend Controller 매핑과 정확히 같아야 한다.
- 공통 응답 래퍼를 벗기는 위치(공통 클라이언트 / 훅)는 기준 코드와 같은 곳.
- `any` 금지. 모르는 형태는 `unknown` + TODO.

## 라우팅
- 퍼블리싱 단계에서 라우트가 이미 있으면 그대로 쓴다. 없으면 기존 라우터 설정에 추가하고, AS-IS URL과의 대응을 주석으로 남긴다.
