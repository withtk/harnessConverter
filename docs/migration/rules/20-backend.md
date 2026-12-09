# Backend·API 설계 규칙 (Java 21 · Spring Boot 3 · MyBatis · Swagger)

분석은 이 규칙대로 분석 노트 6번 "TO-BE 설계안"(API 목록·DTO·처리)을 쓴다. 코드는 쓰지 않는다.
노트를 받아 구현하는 LLM도 이 규칙을 참고한다. TO-BE에 이미 있는 구현과 겹치면 그쪽 관례가 우선이다.

## 구성 단위
- 업무 도메인 하나 = Controller 1 + Service 1 + Mapper 1(+XML) + DTO 여러 개.
- 같은 도메인의 Controller가 이미 있으면 **새로 만들지 않고 메서드를 추가**한다. 같은 SQL을 쓰는 Mapper 메서드가 이미 있으면 재사용한다.
- 여러 JSP가 같은 AS-IS 서버 기능을 부르면 API는 하나만 만든다.
- 화면이 쓰는 데이터는 빠짐없이 API로 만든다. JSP 스크립틀릿·EL로 서버가 화면에 심던 값(`${list}`, `<%= %>`, 세션 값), 공통코드·콤보 목록, 팝업 조회도 포함. 여기서 빠지면 구현한 화면에 데이터가 빈다.

## Controller
- 화면 렌더링용 Controller(JSP 반환)는 만들지 않는다. 모두 `@RestController`, JSON 응답.
- AS-IS URL 하나가 조회/저장을 파라미터(예: `mode=save`, `cmd=`)로 나누면 TO-BE에서는 API를 나눈다: 조회 GET, 등록 POST, 수정 PUT(또는 기준 방식), 삭제 DELETE.
- 메서드마다 출처 주석:
  ```java
  // AS-IS: web/view/sal/salList.jsp → /sal/selectSalList.do → SalDAO.selectSalList (sql id: sal.selectSalList)
  ```
- Controller에는 업무 로직을 두지 않는다. 받기 → Service 호출 → 응답 감싸기만.

## 요청·응답 DTO
- `Map<String, Object>` 로 받거나 돌려주지 않는다. 필드를 명시한 DTO를 만든다.
- 필드 이름은 camelCase. AS-IS 파라미터·컬럼명(`SAL_YM`, `salYm`, `sal_ym`)과의 대응은 MyBatis 매핑(별칭·`mapUnderscoreToCamelCase`·resultMap)으로 맞추고, 원래 이름을 `@Schema(description = "급여년월 (AS-IS: SAL_YM)")` 처럼 남긴다.
- AS-IS의 화면 검증(필수, 길이, 형식)과 서버 검증을 Bean Validation(`@NotBlank` `@Size` `@Pattern`)으로 옮긴다. 검증 문구는 AS-IS 메시지를 그대로 쓴다.
- 날짜·숫자: AS-IS가 문자열(`yyyyMMdd`)로 주고받으면 문자열을 유지한다. 타입을 바꾸면 SQL·화면 양쪽이 바뀌므로 함부로 바꾸지 않는다. 금액은 `BigDecimal`.

## Service
- 업무 로직, 트랜잭션 경계는 Service에. AS-IS에서 한 요청 안에서 함께 처리되던 DB 작업들은 하나의 `@Transactional` 메서드로 묶는다.
- RFC 호출과 DB 저장이 섞이면 규칙 "SAP RFC 이관 규칙"의 순서 규칙을 따른다.
- 세션 값(사용자ID, 부서, 권한 등)은 메서드 인자로 명시적으로 받는다. Service 안에서 세션/Request를 직접 꺼내지 않는다.

## MyBatis
- SQL은 AS-IS 원문을 그대로 옮긴다. 조건·조인·정렬·힌트·함수를 바꾸지 않는다. DB 방언(Oracle 등)도 유지.
- 바인딩 변환: iBatis `#param#` → `#{param}`, `$param$` → `${param}`.
  `${}` 는 SQL 인젝션 위험 → 정렬 컬럼 등 불가피한 경우만 남기고, 가능한 값은 화이트리스트 검사 후 사용하며 `// TODO(migration): ${} 검토` 를 단다.
- iBatis 동적 태그 변환: `<isNotEmpty property="x">` → `<if test="x != null and x != ''">`, `<isEqual>` → `<if test="x == '값'">`, `<iterate>` → `<foreach>`, `<dynamic prepend="WHERE">` → `<where>`.
- Java 코드에서 문자열로 SQL을 조립하던 곳(JDBC, StringBuffer)은 XML 동적 SQL로 옮기되 결과 SQL이 동일한지 주석으로 근거를 남긴다.
- 프로시저 호출은 `statementType="CALLABLE"` 로 옮긴다.
- 페이징: 기준 구현의 방식을 따른다(PageHelper/직접 ROWNUM 등). AS-IS 페이징 SQL이 있으면 그 SQL을 우선한다.

## Swagger
- 모든 Controller에 `@Tag`, 모든 API에 `@Operation(summary = 화면 기능명)`.
- DTO 필드에 `@Schema(description, example)`. description에는 한글 의미 + AS-IS 이름.
- 표기 형식은 기준 Controller의 문구 형식을 그대로 따른다.

## 예외·메시지
- 업무 오류는 기준 구현의 업무 예외 클래스로 던진다. AS-IS 오류 메시지 문구와 코드는 그대로 쓴다.
- try-catch 로 예외를 삼키고 성공 응답을 주지 않는다(AS-IS가 그랬으면 TODO로 표시).

## Java 21
- `var`, record, switch 식, text block 은 기준 구현이 쓰는 범위에서만 쓴다.
- virtual thread, 새 동시성 API 등 기준에 없는 기능은 도입하지 않는다.
