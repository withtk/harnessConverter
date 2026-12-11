# Vert.x 읽는 법 (진입점 하나에서 SQL·외부 연동까지)

"AS-IS 프레임워크 프로필"의 "의존성 찾는 법"이 있으면 그것이 우선이다. 아래는 그 위에 항상 지키는 순서다.
끝까지 읽는다. 읽은 파일은 분석 노트에 경로(백틱)로 남긴다.

## 1. 진입점 목록
- 라우트: `grep -nE '\.(get|post|put|delete|patch|route|routeWithRegex)\s*\(' <소스>` → 경로·방식·`.handler(` / `.blockingHandler(` 대상
- 하위 라우터: `mountSubRouter("/api", sub)`, `route("/api/*").subRouter(sub)` → 접두사를 이어 붙인 전체 경로를 적는다. 못 풀면 `?/x` 로 두고 미확인에
- 경로 자리에 상수가 오면 `static final String` 정의를 찾아 값으로 바꿔 적는다
- EventBus 수신: `consumer("주소"` / `localConsumer(`, 서비스 프록시(`@ProxyGen` 인터페이스 + `ServiceBinder…setAddress`)
- 사내 라우팅 어노테이션·헬퍼는 프로필 3번의 방법을 따른다

## 2. 앞에 걸린 핸들러
- 같은 Router 에 먼저 걸린 `route().handler(…)`(BodyHandler, 인증, 로깅, 사내 필터)를 확인한다. 인증·권한·요청 파싱이 여기서 정해진다

## 3. 핸들러 → 업무 로직
- 핸들러에서 요청 값을 꺼내는 곳(`pathParam`, `queryParam`, `body().asJsonObject()`, 헤더, 토큰·세션 사용자)을 모두 적는다 → 요청 계약
- 응답을 쓰는 곳(`response().setStatusCode`, `end(…)`, 공통 응답 래퍼)과 오류 응답 경로를 모두 적는다 → 응답 계약
- 비동기 체인을 순서대로 따라간다: `compose` / `onSuccess` / `onFailure` / 콜백 / Rx 연산자. 병렬(`CompositeFuture.all/any`, `Future.all`)은 병렬이라고 적는다
- `executeBlocking`·worker verticle 안에서 하는 일은 따로 표시한다 (보통 DB·외부 연동)

## 4. EventBus 홉
- `send` / `request` / `publish("주소"` 를 만나면 같은 주소의 `consumer` 를 grep 해 수신 verticle 로 건너간다
- 수신부가 이 레포에 없으면 "다른 레포(추정): 주소" 로 적고 미확인에 둔다 (전공정은 레포가 여러 개다)
- 메시지 본문·헤더와 reply 모양을 적는다

## 5. 데이터 접근
- SQL ID 또는 Java 안의 SQL 문자열 → SQL 원문까지 연다(iBatis/MyBatis XML, Vert.x SQL 클라이언트 쿼리 문자열, `.sql`, 상수)
- 트랜잭션 시작·커밋·롤백 위치. Future 체인을 넘어 트랜잭션이 이어지는지, 끊기는지
- 외부 HTTP(WebClient)·SAP RFC 호출은 대상·입출력·결과 판정·DB와의 순서

## 6. 다 읽었는지 확인
- 모든 진입점이 SQL 원문 또는 외부 연동까지 이어졌는가?
- 못 따라간 항목은 추측으로 채우지 않는다. 분석 노트 "미확인"에 적는다.
