# JSP 이관 하네스 콘솔

화면에서 AS-IS/TO-BE 경로를 지정하고, JSP 파일마다 하네스 CLI(기본: Claude Code)를 실행해 Spring Boot + React로 이관한다. LLM은 콘솔에서 고르지 않고, Claude Code가 자기 설정대로 연결한 LLM(로컬 Qwen, DeepSeek 등 포함)을 그대로 쓴다.

```
web/ (React) ──HTTP/SSE──▶ server.mjs (127.0.0.1:4317) ──spawn + env──▶ claude -p … ──▶ 로컬 LLM (/v1/messages)
```

## 실행

Node 18+ 필요. `server/`는 Node 기본 모듈만 쓰고, 의존성은 화면(`web/`) 빌드·개발용이다.

### 처음 한 번

```bash
npm ci             # package-lock.json 그대로 설치 (zip 으로 받은 경우 node_modules 가 없으므로 필수)
```

### 그냥 사용

```bash
npm start          # = node server/server.mjs. PORT 환경변수로 포트 변경 (기본 4317)
```

`http://127.0.0.1:4317` 접속. 서버가 빌드된 `web/dist`를 그대로 보여 주므로 `web/dist`가 있으면 빌드 없이 바로 쓸 수 있다. 파일로 직접 열면 동작하지 않음. 모든 입력 항목에 `?` 툴팁 설명 있음.

### 소스 수정

| 고친 곳 | 할 일 |
|---|---|
| 화면 (`web/src`) | 터미널 1: `npm start` / 터미널 2: `npm run dev` → `http://localhost:5173`. 저장하면 즉시 반영 |
| 서버 (`server/*.mjs`) | `npm start` 를 껐다 다시 켠다 (자동 재시작 없음) |
| 화면을 4317 에도 반영 | `npm run build` (타입 검사 후 `web/` → `web/dist`) |

`npm run dev`는 화면만 띄운다. `/api`는 4317의 서버로 넘기고 실행 중인 서버에서 토큰을 받아 페이지에 넣으므로, **서버(`npm start`)가 먼저 켜져 있어야 한다.**

### npm 스크립트

| 명령 | 내용 |
|---|---|
| `npm start` | 서버 실행 (화면 `web/dist` + `/api`), 4317 |
| `npm run dev` | 화면 개발 서버 (Vite), 5173. 서버 필요 |
| `npm run build` | 타입 검사 + 화면 빌드 → `web/dist` |
| `npm run typecheck` | 타입 검사만

## 화면 코드 구조 (`web/src`)

React 19 + TypeScript + Vite, UI는 Mantine, 상태는 zustand.

| 폴더 | 내용 |
|---|---|
| `app/` | 앱 셸(헤더·사이드바·탭), 테마, Provider, 화면 상태(`uiStore`) |
| `api/` | 서버 API 호출(`endpoints.ts`)과 데이터 타입(`types.ts`). 토큰 처리는 `client.ts` |
| `components/` | 재사용 UI. `form/`(도움말 라벨 달린 입력, 경로 입력+폴더 탐색), `list/`(목록 상자·행), `display/`(상태 배지, 요약, 스크롤 상자), `layout/`(도구 막대, 2단 분할, 섹션 제목) |
| `features/` | 기능별 상태 + 화면. `config/`(입력값·프리셋, localStorage), `llm/`(Claude Code가 쓰는 LLM 보기), `scan/`(대상 파일·배지·실행 확인창), `job/`(실행·SSE·로그), `output/`(결과 파일), `doc/`(공통 문서 팝업), `learn/`(학습 라운드·결과 탭·라운드 팝업), `profile/`(프로필 상태·팝업), `settings/`(설정 창), `sidebar/`, `assistant/`(오른쪽 아래 사용법 질문 팝업) |
| `content/help.ts` | `?` 툴팁 설명 |
| `lib/` | 저장소·알림·포맷·줄 단위 비교(`diff.ts`) 등 작은 유틸 |

## 서버 코드 구조 (`server/`, Node 기본 모듈만 사용)

| 파일 | 내용 |
|---|---|
| `server.mjs` | 로컬 서버(127.0.0.1:4317): 화면(`web/dist`) 제공, `/api/*`, 작업 실행·SSE 로그(`.runs/`), 학습 라운드 관리, 설정(`.settings.json`) |
| `analyze.mjs` | AS-IS 지문 추출과 프로필·노트·요약 형식 검증. 프로필은 `.profiles/`에 저장 |
| `archive.mjs` | 아카이브: AS-IS에서 API·SQL·RFC·JS 함수를 정적으로 뽑아 `.profiles/…/archive.json`에 저장, 태스크마다 그 화면 항목만 골라 마크다운으로 |
| `platform.mjs` | OS별 프로세스 실행(Windows `.cmd` 래퍼, 명령줄 길이, 프로세스 트리 종료) |

`.runs/`, `.profiles/`, `.settings.json`은 프로젝트 루트에 생긴다.

`scripts/dry-learn.mjs`: "테스트 (학습·이관 흐름)" 프리셋이 부르는 스크립트(LLM 없이 형식에 맞는 가짜 노트·개정안·요약을 씀). `scripts/dry-code.mjs`: 두 테스트 프리셋이 코드 작성 BE·FE 단계를 흉내 내는 부분(BE면 가짜 Controller + BE 인계 문서, FE면 가짜 화면 훅).

입력 컴포넌트는 모두 `value` / `onChange(값)` 형태라 `useConfigField('asis')`처럼 펼쳐 쓴다.

## 화면

상단 제목 오른쪽 **[학습 | 코드 작성]** 토글로 모드를 고른다(브라우저에 저장). 학습 모드는 헤더가 보라색이고 "학습 모드" 배지가 붙는다.

| 영역 | 학습 | 코드 작성 |
|---|---|---|
| 사이드바 | 경로, AS-IS 분석, 컨텍스트, **4. 학습 현황**(라운드 수·학습한 파일 수·승인 대기) | 경로, AS-IS 분석, 컨텍스트, **4. 기준 구현·화면 매핑**, 5. 실행 환경 |
| 메인 탭 | 대상 파일 · 실행 · **학습 결과** | 대상 파일 · 실행 · 결과 파일 |
| 파일 선택 | 권장 1~5개, 10개 넘으면 실행 막음 (스캔 직후 선택 없음) | 제한 없음 (스캔 직후 전체 선택) |
| 실행 버튼 | "학습 실행 (n개)" — 승인 대기 라운드가 있거나 5개 초과면 확인창 | **[1. BE \| 2. FE]** 단계 토글 + "BE 실행" / "FE 실행 (n개)" — 항상 확인창. FE는 BE 확인된 파일만 실행 |
| 단계 확인 | — | "BE 확인 (n)": 선택한 파일 중 BE 완료 파일을 확인 처리(FE 실행 허용). "확인 취소" |
| TO-BE 쓰기 | `.harness/` 아래 문서만 | 코드 |

- 대상 파일 행 배지: `학습됨 R2`(마지막으로 학습한 라운드), `조각`, 코드 작성 단계 `BE 완료`(확인 대기) → `BE 확인`(FE 대기) → `FE 완료`, `FE 다시`(FE 뒤에 BE를 다시 실행), `이관됨`(단계를 나누기 전 한 번에 이관). 단계 배지를 누르면 BE 인계 문서가 열린다(고칠 수 있음)
- 필터: 학습 모드 전체 / 미학습 / 학습됨 / 이관됨 / 조각, 코드 작성 모드 전체 / 미학습 / BE 전 / 확인 대기 / FE 대기 / FE 완료 / 조각
- 대상 파일 보기: **폴더별**(기본, 트리 — 폴더 행을 누르면 접기·펴기, 폴더 체크박스로 아래 파일 전체 선택, 하위 폴더가 하나뿐인 폴더는 `a/b/`처럼 한 줄로) / **목록**(전체 경로). 경로 필터를 쓰면 모두 펼침
- 스캔 대상 폴더 기본값 `apx3`. 테스트 소스에 apx3가 두 곳 있다: `WebContent/apx3/`(pm·qm 모듈끼리 같은 이름, `/apx3/...` 절대 include와 `../include` 상대 include)과 `WebContent/WEB-INF/jsp/apx3/`(`<jsp:include>`). 같은 이름 JSP가 `WebContent/pm/`에도 있고, 이름이 비슷한 `WebContent/apx30/`은 대상이 아니다
- 스캔은 폴더 구조를 가정하지 않고 AS-IS 아래를 끝까지 내려가 이관 단위 확장자 파일을 모은다(LLM 없음)
  - **조각**: 다른 JSP가 `<%@ include file>` · `<jsp:include page>` · `<c:import url>`로 불러 쓰는 JSP. 코드 작성 모드에서도 처음부터 선택하지 않고, 선택해서 실행하면 확인창에서 경고. `/`로 시작하는 경로는 끝부분으로 찾고, 같은 경로가 여러 앱 폴더에 있으면 부르는 JSP와 가장 가까운 것만 조각으로 본다. Tiles·SiteMesh XML로만 연결된 레이아웃은 못 잡음
  - **건너뛴 폴더**: `build` `out` `bin` `dist` `target` 이름의 폴더는 빌드 결과물로 보고 건너뛴다. 그 안에 대상 파일이 있으면 목록 위에 알리고 "포함해서 다시 스캔"으로 넣을 수 있다(같은 AS-IS를 다시 스캔하면 유지)
- 실행 중에도 토글은 바꿀 수 있지만 실행 버튼은 작업이 끝날 때까지 잠긴다(동시에 한 작업만)

| 위치 | 항목 |
|---|---|
| 왼쪽 1. 경로 | AS-IS 루트(읽기 전용, 프로젝트 전체), 스캔 대상 폴더(선택, 예: `apx3` — 이름만 적으면 AS-IS 아래 어느 깊이든 그 이름의 폴더 전부, 경로로 적으면 그 폴더 하나. 목록은 이 폴더 JSP만, LLM이 읽는 범위는 AS-IS 전체, 프롬프트에 "주 대상 폴더·같은 이름 파일은 전체 경로로 구분" 안내, 분석 샘플도 이 폴더에서), TO-BE 루트(출력), 스캔 |
| 왼쪽 2. AS-IS 분석 | 프레임워크 프로필 만들기·상태·보기, 이관 실행마다 포함 여부 |
| 왼쪽 3. 컨텍스트 | 기본 컨텍스트(프로젝트 배경 → `{{context}}`), 공통 규칙(이번 작업에 덧붙일 코딩 규칙 → `{{rules}}`). 규칙 문서는 이 프로젝트의 `docs/migration/rules/`에 두고, 실행할 때마다 서버가 다시 읽어 공통 규칙 뒤에 파일별 제목을 달아 `{{rules}}`에 넣는다(글 파일만, 파일당 256KB·전체 1MB). AS-IS·TO-BE는 대상 폴더일 뿐 규칙을 두는 곳이 아니다 |
| 왼쪽 4. 실행 환경 | 현재 하네스·이관 단위·LLM·실행 옵션 요약 |
| ⚙ 설정 › LLM (Claude Code) | Claude Code가 쓰는 LLM(읽기 전용)과 값의 출처, 실제 호출 테스트 |
| ⚙ 설정 › 하네스 실행 | 프리셋, 명령 템플릿, stdin, 실행 위치, 동시 실행, 제한 시간, 이관 단위 파일(화면 파일 확장자, 기본 `.jsp`), BE·FE 검증 명령, 추가 환경변수 |
| 왼쪽 4. 기준 구현·화면 매핑 (코드 작성) | 기준 구현(`역할: 경로` 줄마다 → `{{reference}}`), JSP → 퍼블리싱 화면 매핑(줄마다, 작업 JSP 줄만 → `{{screen}}`) |
| 왼쪽 4. 학습 현황 (학습) | 라운드 수, 학습한 파일 수, 승인 대기, "학습 결과 보기" |
| ⚙ 설정 › 프롬프트 템플릿 | 코드 작성 — BE 지시(기본 = `docs/migration/prompts/migrate-be.md`), 코드 작성 — FE 지시(기본 = `migrate-fe.md`), AS-IS 분석 지시, 학습 — 파일별(기본 = `learn-file.md`), 학습 — 종합(기본 = `learn-merge.md`) |

## LLM (Claude Code 설정을 그대로 사용)

콘솔은 LLM 관련 환경변수를 넣지 않는다. Claude Code가 평소처럼 자기 설정을 읽고, 콘솔은 그 결과를 보여 주기만 한다.

- 읽는 곳: 서버 실행 환경변수 → 콘솔 추가 환경변수 → `~/.claude/settings.json` → 실행 위치(기본 TO-BE)의 `.claude/settings.json` → `.claude/settings.local.json` → 관리형 설정. 뒤가 앞을 덮어씀(settings의 `env`)
- 모델: `ANTHROPIC_MODEL`이 settings의 `model`보다 우선
- 화면: 사이드바 "실행 환경"에 요약, ⚙ 설정 › LLM (Claude Code)에 값별 출처. 토큰·키 값은 보여 주지 않음
- 실제 호출 테스트: `claude -p`를 한 번 돌려 실제로 붙은 모델과 응답 확인
- 작업 기록에는 실행 시점의 LLM 요약이 남음

로컬 LLM으로 돌리려면 Claude Code 설정에 넣는다(전체: `~/.claude/settings.json`, 이 이관만: TO-BE의 `.claude/settings.local.json`).

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "http://localhost:11434",
    "ANTHROPIC_AUTH_TOKEN": "local",
    "ANTHROPIC_MODEL": "qwen3-coder:30b",
    "ANTHROPIC_DEFAULT_HAIKU_MODEL": "qwen3-coder:30b",
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"
  }
}
```

- LLM 서버는 Anthropic Messages API(`/v1/messages`)를 지원해야 함. OpenAI 호환만 있으면 LiteLLM 프록시를 앞에 둔다
- 컨텍스트 길이 64k 이상, 도구 호출 지원 코딩 모델 권장
- 콘솔의 추가 환경변수(`.settings.json`, git 제외)는 프록시·`JAVA_HOME` 등 실행 환경용. 하네스 실행 시 항상 넣음

## AS-IS 분석 (프레임워크 프로필)

레거시 프레임워크를 미리 몰라도 된다. 이름 있는 프레임워크든 사내 프레임워크든 같은 방식으로 분석한다.

프로필은 AS-IS를 설명하는 문서라 **AS-IS 경로별로 콘솔 폴더에 저장**한다: `.profiles/<AS-IS 폴더 이름>-<경로 해시>/` (git 제외). TO-BE 저장소를 페이지마다 바꿔도 같은 프로필이 들어가고, TO-BE에는 생성 코드만 남는다. AS-IS는 읽기 전용이라 그 안에는 쓰지 않는다.

1. **지문 (코드, `server/analyze.mjs`)**: import 상위 패키지, 상속·구현, 반복되는 public 메서드 시그니처, XML 루트·DOCTYPE, web.xml, 화면 URL 확장자, 화면 JS에서 자주 부르는 함수, jar·빌드 의존성을 세고 샘플 JSP를 고른다 → `.profiles/…/fingerprint.md`
2. **프로필 (하네스)**: 분석 프롬프트(`{{fingerprint}}` `{{profilePath}}`)로 같은 실행 명령을 1회 실행 → `.profiles/…/asis-profile.md` (섹션 1~7 고정). 하네스는 그 프로필 폴더에서 실행되고 AS-IS는 `--add-dir {{asis}}`로 읽는다. TO-BE는 필요 없다
3. **검증 (코드)**: 섹션 제목, 20,000자 이하, 백틱으로 감싼 파일 경로 중 AS-IS에 실제로 있는 것 3개 이상. 실패하면 "검증 실패"
4. **주입 (코드)**: 이관 작업을 만들 때 프로필을 읽어 고정하고, 모든 태스크의 `{{context}}`에 붙인다. 템플릿에 `{{profile}}`을 쓰면 그 자리에만 넣는다. 스킬처럼 모델이 골라 읽지 않아도 항상 들어간다

- 다시 분석하면 이전 프로필은 `asis-profile.prev.md`로 옮겨지고, 새 프로필이 안 만들어지면 되살린다
- 프로필은 직접 고쳐도 된다. 다음 이관 실행부터 반영된다
- 분석 기록: `.profiles/…/profile.json` (AS-IS 경로·검증 결과). 같은 폴더의 프로필이 다른 AS-IS 경로로 분석된 것이면 화면과 로그에 경고
- 분석 실행 위치가 프로필 폴더라 TO-BE의 `.claude/settings.local.json`은 분석에 적용되지 않는다. 분석에도 같은 LLM을 쓰려면 `~/.claude/settings.json`이나 콘솔 추가 환경변수에 넣는다
- 예전 위치(`TO-BE/.harness/asis-profile.md`)에 프로필이 있고 콘솔에 없으면, 화면에서 그 TO-BE를 열 때 한 번 복사해 온다(같은 AS-IS로 분석한 것만, 원본은 그대로). 복사된 뒤에는 TO-BE의 `.harness/`를 지워도 된다
- 커스텀 명령으로 분석할 때는 하네스가 AS-IS를 읽고 실행 위치(프로필 폴더)에 쓸 수 있어야 한다

## 학습 모드

"학습"은 모델 학습이 아니라 분석 결과를 md로 저장해 다음 실행 프롬프트에 넣는 것이다. 몇 개만 골라 학습 → 사람이 보고 승인 → 프로필이 좋아짐을 반복한 뒤 코드 작성으로 간다. 설계: `docs/harness/learning-mode.md`.

라운드 하나 = 작업(job, kind `learn`) 하나 = 파일별 학습 태스크 n개(role `file`) + 종합 태스크 1개(role `merge`).

1. **파일별 학습** (선택 JSP마다, 학습 프롬프트 — 파일별): 같은 하네스 명령, 프로필은 `{{context}}`에 자동 포함. 결과 `{{notePath}}` 노트 1개
   - 검증: 섹션 `## 1.`~`## 8.`, 8,000자 경고 / 15,000자 실패, AS-IS 실제 경로 2개 이상
   - 통과한 노트는 `learn/notes/` 최신본으로 복사(같은 JSP를 다시 학습하면 덮고, 이전 것은 그 라운드 폴더에 남음)
2. **종합** (마지막 1개, 학습 프롬프트 — 종합): 파일별 노트가 하나라도 통과했을 때만. `{{notes}}`에 통과한 노트 경로 목록, `{{profilePath}}`는 라운드 시작 때 프로필 사본
   - 결과: 프로필 개정안(프로필과 같은 검증) + 라운드 요약(섹션 `## 1.`~`## 6.`)
3. 라운드 상태: 실행 중 → 승인 대기 → 승인됨 / 버림. 종합이 실패하면 종합 실패(노트는 남고 "종합만 다시 실행" 가능). 통과한 노트가 없으면 실패

- 학습 태스크는 항상 TO-BE에서 실행. Claude Code 명령이면 `--allowedTools` 값을 `Read,Glob,Grep,Write`로 바꿔 실행한다(Edit·Bash 없음)
- 실행 전후 TO-BE 파일을 비교해 `.harness/` 밖(점으로 시작하는 폴더 제외)이 바뀌었으면 그 태스크는 "검증 실패"
- 승인 대기 라운드가 있으면 다음 라운드는 개정안이 아니라 현재 프로필로 학습한다(실행 전 경고)

저장 구조 (모두 md, 서버를 다시 켜도 `rounds/*/round.json`에서 목록을 다시 읽음):

```
TO-BE/.harness/
  migrated.json                     ← 코드 작성 단계 기록: 파일마다 { be, confirmed, fe } (예전 { at } 은 한 번에 이관한 것)
  handoff/<AS-IS 상대 경로>.md      ← BE 인계 문서 (BE 단계가 쓰고, 사람이 확인·수정, FE 때 {{handoff}})
  learn/
    notes/<AS-IS 상대 경로>.md      ← 파일별 최신 학습 노트 (코드 작성 때 {{note}})
    rounds/r1/
      round.json                    ← 대상, 상태, 시각, 노트·종합 검증 결과, 기준 프로필 해시
      profile.base.md               ← 라운드 시작 때 프로필 사본 (종합이 읽음)
      profile.proposed.md           ← 프로필 개정안
      summary.md                    ← 라운드 요약
      notes/…md                     ← 이 라운드에서 쓴 노트
콘솔/.profiles/<AS-IS별>/
  asis-profile.md                   ← 승인된 현재 프로필 (지금처럼 AS-IS별로 콘솔에 둠)
  profile-history/r0.md r1.md …     ← 승인할 때마다 이전 프로필 (전부 보관)
```

설계서는 프로필을 `TO-BE/.harness/`에 두지만, 이 콘솔은 이미 프로필을 AS-IS별로 콘솔에 두므로(위 "AS-IS 분석") 그 자리를 그대로 쓰고 이력도 그 옆에 둔다. `profile.json`의 `round`가 현재 프로필의 라운드 번호(분석으로 만든 것은 0).

**학습 결과 탭**: 라운드 목록(`R2 · 3개 · 승인 대기 · 11/29 14:20`, 최신이 위). 누르면 라운드 팝업:

| 탭 | 내용 |
|---|---|
| 요약 | `summary.md` 렌더링. "다음 라운드 추천"의 JSP를 누르면 대상 파일에서 바로 선택 |
| 노트 | 이번 라운드 노트 목록 → 렌더링. "최신 노트 열기·편집" |
| 프로필 변경 | 승인 대기: 지금 프로필 ↔ 개정안, 끝난 라운드: 시작 때 프로필 ↔ 개정안. 줄 단위(추가 초록, 삭제 빨강) |
| 검증 | 개정안·요약·노트별 검증 결과 |

하단: **승인**(현재 프로필 → `profile-history/r<이전>.md`, 개정안 → `asis-profile.md`), **고쳐서 승인**(개정안을 고친 뒤 검증 통과 시 승인, 실패하면 원래 개정안 유지), **버리기**(노트는 남아 코드 작성 때 쓰임), **종합만 다시 실행**(종합 실패·승인 대기), 승인된 라운드는 "이전 프로필(이력) 보기". 규칙 문서 제안(요약 4번)은 보기만 한다.

**코드 작성 단계**: 코드 작성은 **BE 실행 → 사람 확인 → FE 실행**으로 나눈다.
- BE: backend + BE 인계 문서(`.harness/handoff/<JSP>.md`: API·타입·화면 동작·퍼블리싱 화면·TODO). JSP 분석은 여기서 한 번만 한다. 하네스가 인계 문서를 검사(이번 실행에서 썼는지, 섹션 `## 1.`~`## 5.`, 15,000자 이내, TO-BE에 실제로 있는 경로 1개 이상) → 통과 못 하면 "검증 실패". 통과하면 BE 검증 명령 실행
- 확인: 사람이 backend와 인계 문서를 보고(고칠 것은 문서 팝업에서 고침) "BE 확인". BE를 다시 실행하면 확인이 풀린다
- FE: 서버가 BE 확인된 파일만 받는다. 인계 문서 내용이 `{{handoff}}`로 들어가고, backend는 읽기만. 끝나면 FE 검증 명령
- 두 단계 모두 실행 후 바뀐 TO-BE 파일 목록을 로그에 남기고, 반대쪽 폴더(BE→`frontend/`, FE→`backend/`)를 바꿨으면 경고

**코드 작성과 연결**: 이관 태스크마다 그 JSP의 `learn/notes/…md`가 `{{note}}`, 사이드바 기준 구현이 `{{reference}}`, 화면 매핑에서 그 JSP 줄이 `{{screen}}`으로 들어간다. 템플릿에 자리가 없는데 값이 있으면 프롬프트 끝에 붙인다. 실행 로그에 "학습 노트 포함: … (n자)" / "학습 노트: 없음 — 프로필만으로 이관합니다". 승인되지 않은 노트만으로도 코드 작성은 허용(확인창에서 경고).

## 아카이브 (공통 API·SQL·RFC·JS 함수)

AS-IS 하나에 화면이 수백 개여도 쓰는 API·SQL·RFC·공통 JS는 겹친다. 아카이브는 그것을 한 곳에 모아 **사람(아카이브 탭)과 LLM(태스크 프롬프트)이 같은 정보를 보게** 한다.

- **만들기 (코드, LLM 없음)**: 아카이브 탭의 "아카이브 만들기", 또는 학습·코드 작성을 실행할 때 없으면 자동. `server/archive.mjs`가 소스를 훑는다
  - API: XML 매핑(`path`+`class`/`type` 속성을 가진 요소 — 사내 프레임워크·Struts 1), Spring `@…Mapping`, web.xml 서블릿. 처리 메서드에서 서비스·DAO를 따라가며(4단계) SQL id·RFC 이름 문자열을 찾는다
  - Request: 코드에서 꺼내는 이름(`getString("x")`·`getParameter`·`@RequestParam`) + 부르는 SQL의 `#x#`/`#{x}` + 호출하는 JSP가 보내는 키(`gfnAjax(url, { a, b })`, 쿼리 문자열) + 폼 전송이면 폼 필드. 코드가 `put("x")`으로 채우는 것은 "서버가 채움"
  - Response: forward 화면·redirect·ajax, `setResult`/`setAttribute` 키, 메시지·오류 코드, 트랜잭션 여부
  - SQL: iBatis `sqlMap` / MyBatis `mapper`의 구문·테이블·파라미터·원문, 부르는 DAO 메서드
  - RFC: `Z_`·`Y_`·`BAPI_`·`RFC_` 이름. 래퍼(`new RfcParam().set(…)…; call("Z_X", p)`)와 JCo 직접(`fn.getImportParameterList().setValue(v, "I_A")`) 모두에서 Import·Structure 필드·입력/출력 테이블·Export를 뽑는다
  - JS 함수: 공통(.js·include 조각)은 전부, 화면 함수는 2곳 이상에 같은 이름이 있을 때만(본문이 모두 같으면 "공통화 후보"). 호출자 목록(파일·줄·감싼 함수)
- **아카이브 탭**: API·RFC·SQL·JS 함수 탭, 검색, "2곳 이상에서 쓰는 것만", 쓰는 화면 수 많은 순. 항목을 펼치면 위 정보가 한 번에 보이고, API 안에서 RFC 파라미터까지 펼쳐 보인다. `파일:줄`을 누르면 AS-IS 파일, SQL·RFC·API 이름을 누르면 그 항목으로 이동
- **LLM에 넣기**: 학습(파일별)·코드 작성 태스크마다 **그 JSP가 부르거나 그 JSP를 보여 주는 API와 거기 걸린 SQL·RFC·공통 JS만** 마크다운으로 `{{archive}}`에 넣는다(최대 약 14,000자). 템플릿에 `{{archive}}`가 없으면 프롬프트 끝에 붙인다
- **TO-BE 대응 (코드 작성)**: 태스크가 `TO-BE/.harness/archive/out/<JSP>.json`에 `[{ key, tobe, where }]`를 쓰면(`{{archiveOutPath}}`, 없으면 안내를 프롬프트 끝에 붙임) 끝날 때 `TO-BE/.harness/archive-tobe.json`에 합친다. 다음 화면 태스크에는 그 항목이 "**TO-BE 이미 있음 → 재사용**"으로 들어가 같은 서비스를 또 만들지 않게 한다
- **설명 (학습 종합)**: 이번 라운드 화면이 쓰는 항목 중 2곳 이상에서 쓰이고 설명이 없는 것을 종합 태스크에 주고 `rounds/rN/archive-desc.json`에 쓰게 한다(`{{archiveDescPath}}`). **승인할 때** 콘솔 `archive-desc.json`에 반영. 아카이브 탭에서 직접 고친 설명은 LLM이 덮지 않는다
- 저장: `.profiles/<AS-IS별>/archive.json`(정적 추출), `archive-desc.json`(설명), `TO-BE/.harness/archive-tobe.json`(TO-BE 대응)

## 문서 팝업

프로필·개정안·이력·기준 패턴·학습 노트·라운드 요약·지문·AS-IS 파일을 모두 같은 팝업(980px, 높이 80vh)으로 연다.

- 상단: 제목, 파일 경로(복사), 마지막 수정 시각 / 본문 탭: **보기**(md 렌더링: 표·코드 블록·체크박스, `react-markdown` + `remark-gfm`) | **원문** | **편집**(편집 가능한 문서만) / 하단: 다시 읽기, 편집 중 저장·취소
- 백틱 파일 경로 중 AS-IS에 실제로 있는 것은 링크로 보이고, 누르면 그 파일 원문을 같은 팝업에서 연다. 팝업 위 팝업은 만들지 않고 "← 뒤로"로 돌아간다
- 편집 가능: 프로필(`asis-profile.md`), 개정안(승인 대기일 때), `.harness/` 아래 md(기준 패턴, 최신 학습 노트 등). 읽기 전용: 이력, 라운드 요약·라운드 노트 사본, 지문, AS-IS 파일
- 사이드바 "프로필 보기"도 이 팝업(보기·원문·편집·검증·지문 탭)

## 사용법 질문 팝업

화면 오른쪽 아래 말풍선 버튼을 누르면 콘솔 사용법을 자연어로 묻는 팝업이 열린다(`features/assistant/`).

- 질문마다 `claude -p`를 한 번 실행한다. LLM은 이관과 같은 Claude Code 설정을 쓰고, 추가 환경변수도 똑같이 적용된다
- 근거 문서: `README.md` · `docs/migration/README.md` · `docs/harness/learning-mode.md` · 툴팁 설명(`web/src/content/help.ts`). 질문할 때마다 다시 읽어 시스템 프롬프트로 넣는다
- 문서로 부족하면 콘솔 폴더 안에서 읽기 도구(`Read,Grep,Glob`)만 써서 소스를 찾아 답한다. 파일 수정·명령 실행은 못 한다
- **툴팁 연동**: 입력 항목 `?` 툴팁 아래 "이 항목 더 물어보기"를 누르면 팝업이 열리고 입력창 위에 `📌 항목 이름` 칩이 붙는다. 질문과 함께 그 툴팁 원문이 맥락으로 간다. 칩의 ×로 빼면 일반 질문이 된다
- 이전 대화(최근 10개)를 함께 보내 이어서 물을 수 있다. "새 대화"로 비운다. 대화는 새로고침하면 사라진다
- Enter 보내기, Shift+Enter 줄바꿈. 답을 기다리는 동안 "중지"를 누르면 서버가 `claude` 프로세스를 끝낸다(제한 5분)
- 알림은 이 버튼과 겹치지 않게 그 위에 뜬다. 설정 창이 열려 있어도 팝업은 위에 보이고 스크롤된다(Esc는 팝업만 닫음)

## 명령 템플릿

- 셸 없이 실행(따옴표로 인자 구분). 셸이 필요하면 `/bin/sh -c '…'` (Windows: `cmd /c "…"`)
- 서버 OS에 맞춰 자동 처리(`server/platform.mjs`):
  - Windows: `claude` 같은 npm 전역 설치 명령(`.cmd` 래퍼)은 래퍼 안의 `node …\cli.js`를 직접 실행. 모르는 `.cmd`/`.bat`은 `cmd.exe /d /s /c`로 감싸 인자 이스케이프
  - Windows: 명령줄이 한도(약 32,000자)를 넘으면 Claude Code는 `{{prompt}}` 인자를 빼고 stdin으로 넘김(다른 하네스는 경고만 남김 → stdin 옵션 사용)
  - Windows: 명령 템플릿의 역슬래시는 따옴표 앞에서만 이스케이프(경로를 그대로 쓸 수 있게). 검증 명령은 `cmd.exe`, 중지·시간 초과는 `taskkill /T /F`로 하위 프로세스까지 종료
  - macOS·Linux: 검증 명령은 `/bin/sh -c`, 중지는 프로세스 그룹에 SIGTERM → 5초 뒤 SIGKILL
  - 스캔 결과 경로는 OS와 상관없이 `/` 구분(학습·이관 배지 기록과 맞춤)
- 치환자: `{{prompt}}` `{{context}}` `{{asis}}` `{{tobe}}` `{{file}}`(AS-IS 기준 상대 경로) `{{fileAbs}}` `{{name}}` `{{rules}}` `{{profile}}`
- 코드 작성: `{{note}}`(그 JSP의 학습 노트, 없으면 빈 문자열) `{{reference}}`(기준 구현) `{{screen}}`(화면 매핑의 그 JSP 줄) `{{phase}}`(`be`/`fe`) `{{handoffPath}}`(BE 인계 문서 경로) `{{handoff}}`(FE: 인계 문서 내용)
- 아카이브: `{{archive}}`(그 화면이 쓰는 공통 항목) `{{archiveOutPath}}`(코드 작성: TO-BE 대응 JSON 쓸 곳) `{{archiveDescPath}}`(학습 종합: 설명 JSON 쓸 곳)
- 학습: `{{notePath}}`(파일별) `{{notes}}` `{{proposedPath}}` `{{summaryPath}}` `{{profilePath}}`(종합). 공통: `{{role}}`(`file`/`merge`/`migrate`/`analyze`) `{{harness}}`(콘솔 폴더)
- 모르는 치환자는 그대로 두지 않고 **빈 문자열**로 바꾼다(문서에 `{{…}}` 글자가 남지 않게). 대신 실행 로그에 "⚠ 알 수 없는 치환자: {{…}}" 경고
- 기본 컨텍스트: Claude Code 프리셋은 `--append-system-prompt {{context}}`. 명령·프롬프트에 `{{context}}`가 없으면 프롬프트 앞에 자동으로 붙임
- 프리셋: Claude Code, Aider, OpenCode, 테스트(하네스 없이 흐름 확인 — `scripts/dry-run.mjs`), 테스트 (학습·이관 흐름, LLM 없음 — `scripts/dry-learn.mjs`가 형식에 맞는 가짜 노트·개정안·요약·분석 프로필을 쓰고, 코드 작성에서는 프롬프트를 `backend/<이름>.txt`로 저장하며 학습 노트가 들어왔는지 출력. BE·FE 단계 흉내는 `scripts/dry-code.mjs`)

## 흐름

```
브라우저 (React)
 │ ① 경로 지정·스캔   ② 파일 선택 → 실행
 ▼
server.mjs (127.0.0.1:4317)                         ◀── 코드가 정한 흐름
 │ ③ 작업(job) 생성: 파일 1개 = 태스크 1개, 동시 실행 1~8
 │    설정·AS-IS 프로필(.profiles/, AS-IS별)은 이 시점에 고정
 ▼
태스크 (JSP 파일 1개)
 │ 프롬프트 조립: 템플릿 + {{context}}(기본 컨텍스트 + AS-IS 프로필)
 │              + {{rules}}(docs/migration/rules + 공통 규칙) + {{file}} {{asis}} {{tobe}}
 │
 │ ④ spawn (+ 추가 환경변수)
 ▼
claude -p … (하네스)                                ◀── 모델이 판단하는 영역
 │ 읽기 → 판단 → 쓰기 → 반복  ⇄  LLM (Claude Code 자기 설정으로 연결)
 │ 종료 코드
 ▼
⑤ 0이면 BE: 인계 문서 검사 → BE 검증 명령 / FE: FE 검증 명령 (선택)
 │
 ▼
상태: 완료 │ 실패 │ 검증 실패 │ 중지   (실패·중지만 재시도)
 │
 └─▶ ⑥ 로그·상태를 SSE로 화면에 실시간 전송
     기록: .runs/<jobId>/job.json, t<n>.log   결과: TO-BE에서 바뀐 파일
```

1. AS-IS 스캔(`node_modules`·`target`·`build` 등 제외) → 파일 선택 → 실행
2. 파일 1개 = 태스크 1개 = 하네스 1회 실행. 코드 작성은 단계(BE/FE)마다 작업이 따로다. 종료 코드 0이면 BE는 인계 문서 검사 후, FE는 바로 그 단계의 검증 명령(선택) 실행
3. 상태: 완료 / 실패 / 검증 실패 / 중지. 실패·중지만 재시도 가능
4. 결과 파일 탭: TO-BE에서 이번 작업 이후 바뀐 파일

## 서버 API

| 메서드 | 경로 | 내용 |
|---|---|---|
| GET | `/api/fs` | 폴더 탐색 (Windows: 드라이브 목록, `"C:\…"` 따옴표·`C:` 처리, 정션 폴더 표시, `$Recycle.Bin` 등 시스템 폴더 숨김) |
| POST | `/api/fs/pick` | OS 기본 폴더 선택 창 (Windows: PowerShell FolderBrowserDialog / macOS: Finder). 서버 컴퓨터에 뜸 |
| POST | `/api/scan` | AS-IS 스캔 |
| GET·PUT | `/api/settings` | 콘솔 추가 환경변수 |
| GET·POST | `/api/claude/llm` `/api/claude/test` | Claude Code가 쓰는 LLM, 실제 호출 테스트 |
| GET·POST | `/api/jobs` | 작업 목록 / 이관 작업 시작 `{ phase: 'be'\|'fe', prompt, verify, files[], … }` (FE는 BE 확인된 파일만) |
| POST | `/api/code/confirm` | `{ tobe, files[], on }` BE 확인 / 확인 취소 → `{ changed, skipped[] }` |
| POST | `/api/analyze` | AS-IS 분석 작업 |
| GET | `/api/profile` `/api/profile/fingerprint` | 프로필 상태, 지문 |
| GET·POST | `/api/jobs/:id` `…/events`(SSE) `…/stop` `…/retry` `…/tasks/:tid/log` `…/tree` `…/file` | 작업 상세·실시간·중지·재시도(학습은 파일 태스크를 다시 돌리면 종합도)·로그·결과 파일 |
| POST | `/api/learn` | 학습 라운드 시작 `{ files[], filePrompt, mergePrompt, …설정 }` → job (라운드 번호 부여, 최대 10개) |
| GET | `/api/learn/rounds?tobe=` | 라운드 목록 (`round.json`들, 최신이 앞) |
| GET | `/api/learn/rounds/:id?tobe=&asis=` | 라운드 상세: 문서 경로, 개정안·현재·시작 때 프로필, 검증 결과, 다음 라운드 추천 |
| POST | `/api/learn/rounds/:id/approve` | `{ tobe, asis, text? }` (고쳐서 승인이면 본문) → 검증 후 프로필 교체 |
| POST | `/api/learn/rounds/:id/discard` | `{ tobe }` 버림 |
| POST | `/api/learn/rounds/:id/merge` | 종합 태스크만 다시 실행 (종합 실패·승인 대기) |
| GET | `/api/learn/status?tobe=&asis=` | 파일별 학습 상태(마지막 라운드), 승인 대기, 이관됨(FE 완료), `code`(파일별 BE·확인·FE 시각) |
| GET | `/api/archive?asis=&tobe=` | 아카이브 + 설명 + TO-BE 대응. 없으면 `exists: false` |
| POST | `/api/archive/build` | `{ asis, tobe }` 아카이브 다시 만들기(정적 추출) |
| PUT | `/api/archive/desc` | `{ asis, key, desc }` 설명 고치기(빈 문자열이면 지움). key: `api:/x.do` `sql:ns.id` `rfc:Z_X` `js:fn` |
| GET | `/api/doc?root=&path=&tobe=&asis=` | 문서 읽기. `root`: `tobe`(TO-BE 아래) · `profile`(콘솔 프로필 폴더) · `asis`(AS-IS 파일). 응답에 편집 가능 여부, AS-IS에 있는 백틱 경로 목록 |
| PUT | `/api/doc` | `{ root, path, tobe, asis, content }` 저장 — `.md`만, 편집 가능한 문서만(`.harness/` 아래·프로필) |
| POST | `/api/help/ask` | 사용법 질문 `{ question, history[], topic? }` → `{ answer, ok, model, ms }`. 요청을 끊으면 프로세스 종료 |

경로는 모두 `inside()`로 루트 밖 접근을 막는다.

## 보안·기록

- `127.0.0.1`에만 열림. Host·Origin 검사, 페이지에 심은 실행별 토큰 없으면 API 거부
- 로그·작업 기록: `.runs/<jobId>/` (git 제외). 작업 목록은 서버 메모리라 재시작 시 화면에서 사라짐. 학습 라운드는 TO-BE의 `round.json`에서 다시 읽어 남는다(실행 중에 서버가 꺼진 라운드는 노트가 있으면 "종합 실패", 없으면 "실패"로 바뀜)
