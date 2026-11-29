# SAP RFC 이관 규칙

## AS-IS에서 찾는 법
- `grep -rnE 'JCo|JCoDestination|JCoFunction|getFunction\(|getImportParameterList|getExportParameterList|getTableParameterList|execute\(' <AS-IS>`
- 사내 RFC 래퍼가 있으면(프로필 참고) 그 클래스의 호출 지점을 grep 한다.
- RFC 호출마다 적는다:
  - Function Module 이름 (예: `Z_SD_GET_ORDER_LIST`)
  - IMPORT 파라미터: SAP 필드명 ← 값의 출처(화면 파라미터/세션/상수/DB 결과)
  - TABLES / STRUCTURE 입력: 행마다 넣는 필드
  - EXPORT / TABLES 출력: 읽는 필드와 화면·DB 어디로 가는지
  - 결과 판정: `E_RETURN`, `RETURN` 구조의 `TYPE`(S/E/W/A), `MESSAGE` 등 성공/실패를 무엇으로 판단하는지
  - 대상 SAP 시스템(Destination 이름, 클라이언트) — 값이 아닌 **이름**만

## TO-BE 구현
- TO-BE의 RFC 공통 클라이언트(기준 구현에 있으면)를 쓴다. JCo를 화면 Service에서 직접 다루지 않는다.
- **공통 클라이언트가 없으면 새로 만들지 않는다.** 대신 도메인 Service가 의존할 인터페이스만 두고(기준 구현에 RFC 예시가 있으면 그 모양), 구현부는 아래 "RAP 서비스" 규칙대로 목 구현으로 둔다(`// TODO(migration): RFC 공통 클라이언트 없음` 도 함께 남긴다).
- RFC 호출은 도메인별 RFC 전용 클래스(예: `SalRfcClient` 또는 기준 이름 규칙)에 모은다. Service는 그 클래스의 메서드만 부른다.
- 입력·출력은 DTO로 정의한다. SAP 필드명은 상수/주석으로 남긴다:
  ```java
  // RFC: Z_SD_GET_ORDER_LIST  IMPORT I_VKORG ← request.salesOrg / TABLES ET_LIST → OrderRfcRow
  ```
- SAP 필드 이름·자릿수·형식을 바꾸지 않는다. 앞자리 0 채움(ALPHA 변환), 날짜 `yyyyMMdd`, 금액·수량 소수점, 단위·통화 처리를 AS-IS와 똑같이 옮긴다.
- 결과 판정 로직(RETURN TYPE 'E'/'A' 이면 실패 등)을 그대로 옮기고, 실패 시 기준 구현의 업무 예외로 SAP 메시지를 담아 던진다.
- 접속 정보(호스트, 사용자, 비밀번호, 클라이언트 번호)는 코드·설정 파일에 쓰지 않는다. AS-IS에서 보이더라도 옮기지 않는다.

## RAP 서비스 — service path 미정 (목 데이터)
TO-BE에서 SAP는 RAP(OData) 서비스로 호출한다. **RAP service path가 아직 정해지지 않았다.** 정해질 때까지 RAP를 부르는 부분은 목 데이터로 만든다.
- service path·엔티티셋·OData URL을 지어내지 않는다. 기준 구현이나 작업 지시에 RAP 경로가 있으면 그것을 쓰고, 없으면 목으로 둔다.
- 구조: 도메인별 RAP 클라이언트 **인터페이스**(예: `SalRapClient`)와 **목 구현**(예: `SalRapClientMock`, `@Component`) 두 개를 둔다. Service는 인터페이스만 부른다. 나중에 실제 구현으로 목 클래스 하나만 바꾸면 되게 한다.
  기준 구현에 RAP/RFC 공통 클라이언트나 목 패턴이 있으면 그 모양을 따른다.
- 목 구현 클래스와 메서드마다 출처와 표시를 남긴다:
  ```java
  // TODO(migration): RAP service path 미정 — 목 데이터. AS-IS RFC: Z_SD_GET_ORDER_LIST
  // IMPORT I_VKORG ← request.salesOrg / TABLES ET_LIST → OrderRfcRow
  ```
- 입력·출력 DTO와 SAP 필드 매핑은 위 "TO-BE 구현" 규칙대로 실제처럼 정의한다. 목은 **값만** 가짜다. 필드 이름·타입을 목에 맞춰 줄이지 않는다.
- 목 데이터 내용:
  - 조회: 출력 DTO 2~3행. 모든 필드를 채우고 AS-IS 형식을 지킨다(앞자리 0 채움, 날짜 `yyyyMMdd`, 금액 소수점, 통화·단위).
  - 가짜인 것이 보이게 한다(예: 이름·텍스트에 `MOCK` 포함). 실제 고객·거래처·사원 데이터를 AS-IS나 DB에서 옮겨 쓰지 않는다.
  - 입력값이 결과에 바로 드러나는 키(조회 조건으로 받은 코드 등)는 입력값을 그대로 넣어 돌려준다.
  - 저장·전송: 상태를 바꾸지 않고 성공 결과(RETURN TYPE `S`)를 돌려준다.
- 결과 판정·업무 예외 로직은 Service 쪽에 AS-IS대로 둔다. 목이 성공만 돌려줘도 실패 분기를 지우지 않는다.
- DB와 섞인 처리에서도 호출 순서는 아래 규칙대로 유지한다(목이어도 순서를 바꾸지 않는다).
- frontend에는 목을 만들지 않는다. FE는 RAP가 섞인 API도 일반 API처럼 backend에 연결한다.
- 표시: BE 인계 문서 1번 "SQL ID / RFC" 칸에 `RFC명 (RAP 목)`, 5번에 "RAP 목 데이터 — 값은 가짜" 를 적는다. 결과 요약의 "RFC 호출 목록" 비고에도 `RAP 목` 을 적는다.

## DB와 RFC가 섞인 처리
- RFC는 DB 트랜잭션으로 롤백되지 않는다. AS-IS의 호출 **순서를 그대로** 유지한다.
- AS-IS가 "RFC 성공 후 DB 저장"이면: RFC 호출 → 성공 확인 → `@Transactional` DB 저장.
- AS-IS가 "DB 저장 후 RFC"이고 RFC 실패 시 DB를 되돌리지 않았다면 그 동작도 그대로 두고 TODO로 표시한다(임의로 보상 로직을 만들지 않는다).
- BAPI 커밋(`BAPI_TRANSACTION_COMMIT`)·같은 세션 유지(JCoContext begin/end)를 쓰고 있으면 반드시 같은 순서로 옮기고 결과 요약에 명시한다.

## 확인 못 하는 것
- 실제 SAP 호출은 로컬에서 검증할 수 없다(RAP service path가 정해지기 전까지는 목 데이터). RFC가 들어간 API는 결과 요약의 "RFC 호출 목록"에 함수명·입출력 필드를 표로 남겨 사람이 확인하게 한다.
