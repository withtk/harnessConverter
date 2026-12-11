# 설계: JSP 말고 다른 AS-IS — 전공정(Vert.x) 백엔드

> 상태: **일부 구현, 범위 확정(2026-12-11).** AS-IS는 두 종류뿐이고 서로 섞이지 않는다.
> - **전공정 = Vert.x**, 레포 여러 개. **레포 하나 = 프로젝트 하나**(프로필도 레포마다). 모든 레포가 분석 대상이고, 읽기만 하는 common 레포는 없다.
> - **후공정 = JSP**, 레포 하나.
>
> 구현된 것: 종류(`server/kinds.mjs`) · **종류는 하네스가 판별(사람이 고르지 않음, 3.2와 다름)**: `.jsp` 있으면 후공정(Vert.x import가 더 많으면 전공정), 없으면 전공정, 스캔마다 다시 판별 ·
> `.profiles/<종류>/<이름>/` 저장 · 종류별 스캔 확장자(전공정 `.java`) · **전공정 목록 = `.java` 컨트롤러**(확장자 설정 무시): 등록문 정규식·`…Controller.java` 이름·프로필 8번 "진입점 파일"(4.3의 `harness-scan` 블록 대신) 중 하나면 올림, 프로필 없이도 바로 나옴 ·
> 종류별 프롬프트(`docs/migration/prompts/<종류>/`)·규칙(`rules/공통` + `rules/<종류>`)·노트 섹션(전공정 9개)·프로필 섹션(전공정 8개) · 설정의 프롬프트·컨텍스트·규칙 종류별 저장 · 지문의 진입점 샘플·진입점 후보 파일 목록.
> 이 문서에서 **버린 것**: 루트 여러 개·`common:경로` 표기·라이브러리 프로필(3장 전체), 종류 어댑터를 위한 JSP 코드 이동(0단계).
> 이 문서에서 **바꾼 것**: 종류를 사람이 고치는 것(3.2) → 하네스가 늘 둘 중 하나로 정함. `harness-scan` 블록(4.3) → 프로필 8번 "진입점 파일" 목록. "내부" 필터(4.2의 3) → 목록에 컨트롤러만 올리고 내부 소스는 아예 빼기.
> **아직 안 한 것**: 진입점 묶음(핸들러 클래스 단위, 4.2) — 지금은 `.java` 파일 하나가 분석 단위, 아카이브의 Vert.x 추출기(7장).
> 아래는 처음 설계안 그대로 둔다(버린 부분 포함).

## 1. 무엇이 다른가

| | 지금 (JSP) | 새 AS-IS (Vert.x + iBatis) |
|---|---|---|
| 분석 단위 | JSP 파일 (스캔으로 바로 나옴) | **진입점 묶음**: HTTP 라우트, EventBus 주소. 파일이 아니라 코드 안의 등록문에서 나온다 |
| 진입 | URL → web.xml·command XML → Command 클래스 | `router.get("/x").handler(...)`, `route().subRouter(...)`, `eventBus().consumer("addr")`, `@ProxyGen` 서비스, OpenAPI `RouterBuilder.operation("id")`, 또는 **common에 있는 사내 라우팅 어노테이션** |
| 호출 사슬 | 동기 호출 (Command → Service → DAO) | **비동기**: Future/Promise·콜백 체인, `executeBlocking`/worker verticle, EventBus 홉(다른 verticle로 건너감), `CompositeFuture.all` |
| SQL | iBatis sqlMap (지금도 파싱함) | 같음 — `sqlMapClient.queryForList("Ns.id")`, `#x#`, `$x$`, `<dynamic>`. **재사용** |
| 트랜잭션 | 프레임워크 Command 단위 | iBatis `startTransaction/commitTransaction/endTransaction` 을 코드에서 직접, 또는 blocking 블록 안에서. Future 체인을 넘어 묶이지 않는 경우가 함정 |
| 소스 위치 | 저장소 하나 | **본 저장소 + common 저장소** (기반 Verticle·Handler, DAO 기반, 응답 래퍼, 유틸, 사내 어노테이션이 common에 있을 가능성 큼) |
| 노트 6번의 핵심 | 화면이 부르던 것을 API로 새로 설계 | **기존 API 계약 보존**(경로·JSON 모양·상태 코드·오류 형식) — 이미 이 API를 부르는 클라이언트가 있다 |

나머지(프로필 7섹션, 라운드, 승인, 아카이브, Claude Code 실행·도구 제한, `.profiles/` 저장)는 그대로 쓴다.

## 2. 큰 그림: "프로젝트 종류(kind)" 어댑터

```
프로젝트 = { kind, roots[], scanDirs, tobe }
                 │
   ┌─────────────┴──────────────┐
   kinds/jsp.mjs (지금 코드를 옮김)   kinds/vertx.mjs (새로)
   - scanUnits()                  - scanUnits()      : 라우트·EventBus 등록문을 정적으로 찾음
   - fragments()                  - groupUnits()     : 핸들러 클래스/경로 접두사로 묶음
   - fingerprint 추가 마커          - fingerprint 추가 마커 (io.vertx, AbstractVerticle, Router, com.ibatis)
   - archive 추가 추출기            - archive 추가 추출기 (라우트, EventBus send↔consumer, sqlMap 호출부)
   - prompts/{analyze,learn-file,learn-merge}.md
   - noteSections, rulesDir
```

서버(`server.mjs`)는 kind 에 대해 모르고 어댑터의 함수만 부른다. 지금 JSP 관련 코드(`markFragments`, `INCLUDE_RES`, 화면 확장자, `NOTE_SECTIONS`)는 `kinds/jsp.mjs` 로 옮기기만 하고 동작은 바꾸지 않는다.

```js
// server/kinds/<kind>.mjs 가 내보내는 것
export default {
  id: 'vertx', label: 'Vert.x + iBatis 백엔드',
  detect(scanStats) {},                       // → { score, evidence:["Verticle 12", …] } (3.2)
  unitLabel: '진입점',                         // 화면 문구: "JSP 분석됨 x / N" → "진입점 분석됨 x / N"
  async scanUnits(roots, scanDirs) {},         // → [{ id, title, root, file, line, items:[{method, path|address, handler, line}] }]
  markers: [...],                              // fingerprint MARKERS 에 더함
  extractors: { java(rel, text) {} },          // archive 에 더함
  prompts: { analyze, learnUnit, learnMerge }, // docs/migration/<kind>/prompts/*.md
  noteSections: [...],
  rulesDir: 'docs/migration/rules',            // 공통 규칙 + kind 전용 폴더(rules/vertx/)
};
```

## 3. 여러 루트: 본 저장소 + common 저장소

### 3.1 프로젝트 팝업
- AS-IS 칸을 **루트 목록**으로: `본(main)` 1개 + `common` 여러 개(이름 붙임, 예: `common`, `common-db`). 모두 읽기 전용.
- 종류(kind)는 열 때 코드가 판별하고(3.2), 팝업에 근거와 함께 보여 준다. 사람이 바꿀 수 있다.
- 분석할 폴더(scanDirs)는 지금처럼 본 루트 안에서만. common 은 분석 **대상**이 아니라 **읽을 거리**다.

### 3.2 종류 판별 (열 때, LLM 없음)
본 루트만 본다(분석할 폴더를 정했으면 그 안만). common 에도 `io.vertx` import 가 있을 수 있어 넣으면 판별이 틀어진다.
지문(`fingerprint`)이 이미 세는 확장자·import 에 점수만 매기므로 몇 초면 끝난다.

| 신호 | JSP | Vert.x |
|---|---|---|
| 파일 | `.jsp`·`.jspf` 개수 | — |
| 설정 | `web.xml` servlet-mapping, JSP include 관계 | — |
| import | `javax.servlet` / `jakarta.servlet` | `io.vertx.*` 를 import 하는 파일 수 |
| 클래스 | Servlet·Command 기반 클래스 상속 | `extends AbstractVerticle`, `Router.router(`, `eventBus().consumer(` |
| 빌드 | — | `vertx-core`·`vertx-web` 의존성, main 이 `io.vertx.core.Launcher` |

| 결과 | 동작 |
|---|---|
| 한쪽이 분명함 | 그 종류로 정한다. 팝업에 근거: "Vert.x 백엔드로 판별 (Verticle 12, 라우트 87, JSP 0)". 그대로 열면 된다 |
| 둘 다 상당함 (한 저장소에 JSP 화면과 Vert.x 서버) | 정하지 않고 사람이 고르게 한다. 프로젝트 하나 = 종류 하나로 두고, 분석할 폴더를 나눠 프로젝트를 두 개로 연다 |
| 둘 다 아님 (Spring MVC 등) | "지원하지 않는 종류"로 알리고 분석을 시작하지 않는다 |

- 판별 결과와 사람이 고친 값은 `project.json` 의 `kind` 에 저장한다. 그 뒤로는 다시 열어도 저장된 값을 쓰고 판별이 바뀌지 않는다(근거만 새로 보여 준다).
- 전체 구조 분석에서 LLM 이 쓴 프로필 1번(프레임워크 식별)이 판별과 다르면 경고한다. 예: "Vert.x 로 판별했는데 프로필은 Spring WebFlux 라고 함".
- 판별 기준(점수·문턱값)은 `kinds/*.mjs` 가 `detect(scanStats)` 로 내보낸다. 종류를 더하면 그 어댑터의 `detect` 만 추가한다.

### 3.3 경로 표기와 검증
- 노트·프로필의 백틱 경로: 본 루트는 지금처럼 상대 경로, 그 밖의 루트는 `이름:상대경로`.
  예: `` `src/main/java/com/x/order/OrderHandler.java` ``, `` `common:src/main/java/com/x/fw/BaseHandler.java` ``
- `citedPaths()` 는 접두사로 루트를 고르고 존재를 검사한다. 접두사 없는 경로는 지금과 같으므로 JSP 프로젝트는 영향 없음.
- 하네스 명령: 루트마다 `--add-dir`. 프롬프트에는 `{{asis}}` 대신(호환을 위해 `{{asis}}`=본 루트 유지) `{{roots}}` 표:
  ```
  | 이름 | 경로 | 역할 |
  | (본) | /src/order-api | 분석 대상 |
  | common | /src/common-lib | 공통 라이브러리, 읽기만 |
  ```
- "AS-IS가 바뀌면 실패" 스냅샷 검사(`tobeSnapshot`/`snapshotDiff` 방식)를 **모든 루트**에 건다.

### 3.4 common 버전 맞추기
본 저장소가 쓰는 common 이 common 저장소의 지금 HEAD 와 다를 수 있다. 정적 검사로 경고만 한다.
- 본 저장소 `build.gradle`/`pom.xml` 의 common 의존성 버전 ↔ common 저장소의 `version`·git 태그·HEAD 커밋
- 다르면 프로젝트 팝업과 실행 팝업에 "본 저장소는 common 1.4.2 를 쓰는데, 연 common 은 1.6.0(HEAD abc123)" 경고. 맞는 태그를 체크아웃해서 열라고 안내(콘솔은 git 을 건드리지 않는다)
- 프로필 메타(`meta`)에 루트별 커밋 해시를 남겨, 나중에 프로필이 어느 소스 기준인지 알 수 있게

### 3.5 common 은 "라이브러리 프로필"로 한 번만
common 저장소는 여러 백엔드(어쩌면 JSP 쪽도)가 같이 쓴다. 매번 처음부터 읽히지 않도록:
- `.profiles/_lib/<common 이름>-<경로 해시>/` 에 **아카이브**(정적 추출, LLM 없음)와 **라이브러리 프로필**(LLM 1회)을 둔다. 키는 common 경로 + 커밋.
- 라이브러리 프로필 섹션(고정): `1. 무엇을 주는가` / `2. 기반 클래스·인터페이스` (Verticle·Handler·DAO 기반, 상속해 쓰는 법) / `3. 라우팅·등록 방식` (사내 어노테이션, 헬퍼) / `4. 요청·응답·오류 형식` (공통 응답 래퍼 JSON, 예외 → 상태 코드) / `5. DB·트랜잭션 헬퍼` (SqlMapClient 얻는 법, blocking 처리) / `6. 인증·세션·공통 핸들러` / `7. TO-BE 대응` / `8. 미확인`
- 본 프로젝트의 프로필·노트 실행 때 `{{context}}` 에 함께 붙는다(지금 프로필 주입과 같은 방식). 다른 백엔드 프로젝트도 같은 common 을 붙이면 그대로 재사용.
- 승인 흐름은 본 프로필과 같게: 라운드 종합(learn-merge)이 "common 에 대해 새로 안 것"을 라이브러리 프로필 개정안으로도 낼 수 있게 한다(분석 기록 팝업에 탭 하나 추가).

## 4. 분석 단위: 진입점 묶음

### 4.1 정적 스캔 (`kinds/vertx.mjs` · `scanUnits`, LLM 없음)
Java 소스를 훑어 등록문을 찾는다. 정규식 + `archive.mjs` 의 `maskComments`/`matchBrace` 재사용.

| 찾는 것 | 패턴 예 |
|---|---|
| HTTP 라우트 | `router.(get|post|put|delete|patch|route)\("…"\)` … `.handler(` / `.blockingHandler(`, `route(HttpMethod.X, "…")`, `routeWithRegex` |
| 하위 라우터 접두사 | `mountSubRouter("/api", sub)`, `route("/api/*").subRouter(sub)` → 접두사를 이어 붙임(같은 파일·필드 이름까지만, 못 풀면 `?/x` 로 두고 LLM이 확인) |
| OpenAPI | `RouterBuilder` + `operation("opId").handler(` → 스펙 yaml 에서 경로·방식 |
| EventBus 수신 | `eventBus().consumer("addr"` / `localConsumer(`, `ServiceBinder…setAddress("addr")` + `@ProxyGen` 인터페이스 |
| EventBus 송신 | `.request("addr"` / `.send(` / `.publish(` → 아카이브에서 수신부와 이어 **호출 사슬의 홉**으로 |
| 상수 | `static final String X = "/orders"` 를 먼저 모아 경로·주소 자리의 상수를 풀어 줌 |
| 사내 방식 | 정적으로 못 찾는 등록 방식(common 의 `@Route("/x")` 등)은 **프로필 3번 "의존성 찾는 법"의 정규식**을 받아 다시 스캔 (4.3) |

결과 행: `POST /api/orders → OrderHandler.create (src/…/OrderHandler.java:42)`, `EB order.confirm → OrderService.confirm`.

### 4.2 묶기
라우트 하나를 단위로 하면 노트가 수백 개가 되고 공통 맥락이 반복된다. 기본 묶음:
1. **핸들러 클래스**(라우트가 가리키는 메서드가 있는 클래스) 하나 = 단위 하나
2. 한 클래스에 라우트가 많으면(기본 8개 초과) **경로 접두사**로 나눔: `OrderHandler [/api/orders/*]`, `OrderHandler [/api/orders/{id}/items/*]`
3. EventBus 전용 consumer(HTTP 없이 다른 verticle 이 부르는 것)는 따로 단위로. 단 HTTP 단위의 사슬 안에서 이미 읽히므로 목록 필터에서 **"내부"**(JSP 의 "조각"에 해당)로 표시하고 기본 목록에서 뺀다

목록 화면: 왼쪽은 지금 트리 그대로 쓰되 행이 파일이 아니라 단위(`OrderHandler · 5 routes`). 펼치면 라우트 행. 배지 `분석됨 R2`, `내부`.

### 4.3 스캔 규칙을 프로필이 고쳐 나간다
프로필 3번 끝에 기계가 읽는 블록을 하나 둔다(선택):

````md
```harness-scan
route:    '@Route\(\s*method\s*=\s*(\w+)\s*,\s*path\s*=\s*"([^"]+)"'
handler:  next-method
eventbus: '@Consumer\("([^"]+)"\)'
```
````

- 전체 구조 분석 때 LLM 이 정적 스캔이 놓친 등록 방식을 이 블록으로 제안 → 프로필 승인 시 스캐너가 사용 → 목록이 늘어남
- 정규식은 서버가 실행 전에 컴파일·시간 제한 검사. 이상하면 무시하고 경고

## 5. 노트 형식 (Vert.x 단위용, `docs/migration/vertx/prompts/learn-unit.md`)

```
# 분석 노트: {{unit}}
## 1. 요약           — 도메인, 기능, 라우트 수, 외부 연동(DB/EventBus/HTTP 외부/SAP 등)
## 2. 진입점         — | # | 방식 | 경로·주소 | 핸들러 | 앞에 걸린 핸들러(BodyHandler·인증·사내 필터) | 권한 |
## 3. 요청·응답 계약 — 라우트마다: 경로·쿼리·바디 필드 | 응답 JSON 모양 | 상태 코드 | 오류 형식(공통 래퍼면 common 경로)
## 4. 호출 사슬      — 라우트 → 핸들러 → (EventBus 주소 → 수신 verticle) → 서비스 → DAO → SQL ID / 외부 호출. 단계마다 경로 백틱
## 5. 비동기·스레드  — Future 체인 순서, 병렬(CompositeFuture.all/any), executeBlocking·worker 여부, 타임아웃, 중간 실패 시 동작(앞 단계 되돌림 여부)
## 6. 데이터·트랜잭션 — SQL ID·원문 위치·동적 조건·$x$ 사용 / 트랜잭션 경계(start/commit/end 위치) / 캐시·공유 데이터(SharedData, LocalMap)
## 7. TO-BE 설계안   — JSP 노트 6번과 같은 표 + "계약 보존" 열(같음/바뀜과 이유). 비동기 → 동기 변환 방침
## 8. 프로필과 다른 점·새로 알게 된 것 (common 에 관한 것은 따로 표시 → 라이브러리 프로필 개정안으로, 3.5)
## 9. 미확인
```

검증: 섹션 `## 1.`~`## 9.`, 실제 경로 2개 이상(지금 `validateDoc` 그대로, 섹션 목록만 kind 에서).

## 6. 규칙 문서 추가 (`docs/migration/rules/vertx/`)

| 파일 | 내용 |
|---|---|
| `40-vertx-tracing.md` | Vert.x 읽는 법: 등록문 → 핸들러 → EventBus 홉 따라가기, 하위 라우터 접두사, 핸들러 체인(인증·바디) 확인, common 으로 넘어가는 지점 |
| `45-async-to-sync.md` | Future/콜백 → Spring MVC 동기 코드 변환 원칙: 순서 보존, `all()` 은 의미상 병렬이 필요할 때만 병렬 유지, 부분 실패 동작 기록, blocking 블록 안의 트랜잭션을 `@Transactional` 경계로 |
| `25-api-contract.md` | 기존 API 계약 보존: 경로·필드 이름·null 처리·숫자/날짜 형식·오류 JSON·상태 코드를 그대로. 바꿔야 하면 노트에 "바뀜"과 이유 |

`20-backend.md`(MyBatis 변환), `50-sap-rfc.md` 는 그대로 공유. 실행할 때 `{{rules}}` 에 공통 규칙 + 그 kind 의 폴더만 넣는다.

## 7. 지문·아카이브 확장

- `MARKERS` 에 추가: `Vert.x` (`io\.vertx`), `Vert.x Web` (`io\.vertx\.ext\.web`), `Vert.x Service Proxy` (`@ProxyGen`), `RxJava/Mutiny` (`io\.reactivex|io\.smallrye\.mutiny`) — 비동기 스타일이 노트 5번에 영향
- 지문에 Vert.x 항목: Verticle 목록과 배포 방식(`deployVerticle`, worker 옵션), 라우트 수, EventBus 주소 수, `executeBlocking` 사용 수, iBatis 호출부 수
- 아카이브(`archive.mjs`) 추출기 추가:
  - 라우트·EventBus 수신/송신 → 송신 ↔ 수신을 주소로 이어 `relatedItems` 가 EventBus 를 건너 따라가게
  - iBatis 호출부 `(queryForList|queryForObject|queryForMap|insert|update|delete)\("([\w.]+)"` → 이미 파싱하는 sqlMap 항목과 연결
  - 루트 여러 개: 본 루트 아카이브 + common 아카이브(3.5)를 합쳐서 조회. 항목 키에 루트 이름
- 태스크마다 그 단위 항목만 골라 마크다운으로 넣는 지금 방식(`archiveMarkdown`)을 단위(파일 여러 개 + 라인 범위) 기준으로

## 8. 저장 구조

```
.profiles/<본 루트 폴더 이름>/            ← 키 = 본 루트 폴더 이름 (지금과 같음, kind 는 meta 에)
  <이름>-profile.md, profile-history/, rounds/   ← 그대로
  screens/…                                ← JSP 프로젝트(그대로)
  units/<단위 id>/note-rN.md                 ← Vert.x 프로젝트. 단위 id 예: OrderHandler@api-orders
  project.json                             ← { kind, roots:[{name,path,commit}], scanDirs }
.profiles/_lib/<common 이름>-<해시>/
  archive.json, lib-profile.md, lib-profile-history/
.profiles/index.json                       ← 경로 → 폴더 (common 도 등록)
```

단위 id 는 스캔이 바뀌어도(라우트 추가) 유지되게 "클래스 FQCN + 접두사" 로 만든다. 같은 id 가 사라지면 목록에 "사라짐"으로 남겨 노트를 잃지 않는다.

## 9. 단계별 진행

| 단계 | 내용 | 끝났다고 보는 기준 |
|---|---|---|
| 0 | kind 어댑터 틀만: 지금 JSP 코드를 `kinds/jsp.mjs` 로 옮김 | JSP 테스트 소스로 스캔·라운드 결과가 전과 같음 |
| 1 | 루트 여러 개 + 종류 판별: 프로젝트 팝업, `detect`, `--add-dir` 여러 개, `이름:경로` 검증, 모든 루트 스냅샷 검사 | JSP 프로젝트에 common 을 붙여도 동작, 경로 검증 통과 |
| 2 | `kinds/vertx.mjs`: 정적 스캔·묶기, 프롬프트 3개, 노트 9섹션, 규칙 3개 | `test-source/` 에 작은 Vert.x+iBatis 샘플(+common 샘플) 을 만들어 라운드 1회 승인까지 |
| 3 | 아카이브: 라우트·EventBus·iBatis 호출부, common 아카이브 합치기 | 노트의 호출 사슬이 EventBus 를 건너 SQL 까지 이어짐 |
| 4 | 라이브러리 프로필(common 1회 분석, 개정안 승인) + 버전 경고 | 두 번째 프로젝트에 같은 common 을 붙였을 때 다시 분석하지 않음 |
| 5 | 프로필의 `harness-scan` 블록으로 스캔 보강 | 사내 어노테이션 라우트가 목록에 나옴 |

0~2 만으로 "돌아간다", 3~5 는 정확도와 비용을 위한 것.

## 10. 정해야 할 것 (답에 따라 설계가 바뀌는 곳)

1. **이 백엔드를 누가 부르나?** JSP 화면(지금 분석하는 그 시스템)이 부르면, JSP 노트의 서버 호출 목록과 Vert.x 단위를 서로 링크해야 한다(JSP 노트 4번 사슬이 Vert.x 노트로 이어짐). 별도 SPA·외부 시스템이면 계약 보존(25번 규칙)이 가장 중요해진다.
2. **TO-BE 도 Spring Boot 3 + MyBatis(동기)인가?** WebFlux 등 비동기로 가면 45번 규칙과 노트 5·7번이 달라진다.
3. **common 을 TO-BE 에서도 쓰나, 새로 만드나?** 쓰면 노트 7번에 "common 그대로" 표시, 새로 만들면 라이브러리 프로필 7번이 TO-BE 공통 모듈 설계 근거가 된다.
4. **Vert.x 버전**(3.x 콜백 vs 4.x Future)과 RxJava 사용 여부 — 스캔 패턴과 노트 5번 작성 난이도가 달라진다.
5. **SAP RFC·외부 HTTP 호출이 이쪽에도 있나?** 있으면 `50-sap-rfc.md` 와 외부 연동 섹션을 그대로 붙인다.
