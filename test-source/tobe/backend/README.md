# erp-pm-backend

ERP PM(설비보전) 백엔드. AS-IS JSP(`*.do`) 를 REST API 로 옮기는 대상 프로젝트.

- Java 21 · Spring Boot 3.5 · Gradle 8.14 (wrapper)
- MyBatis (mybatis-spring-boot-starter 3.0) · Swagger (springdoc-openapi 2.9)
- DB: `local` 프로필 = H2 인메모리(Oracle 호환 모드), `prod` 프로필 = Oracle

## 실행

```bash
./gradlew bootRun          # local 프로필, http://localhost:8080
./gradlew test
```

- Swagger UI: http://localhost:8080/swagger-ui.html
- H2 콘솔: http://localhost:8080/h2-console (JDBC URL `jdbc:h2:mem:erp`, user `sa`)
- 운영: `SPRING_PROFILES_ACTIVE=prod DB_URL=... DB_USERNAME=... DB_PASSWORD=... java -jar build/libs/*.jar`

## 패키지 규칙

```
com.erp
├ common/           공통 (api 응답, 예외, 페이징, 설정, 공통코드)
└ pm/<기능>/        업무 — equipment(설비), workorder(작업지시)
   ├ XxxController  @RestController  /api/pm/<기능>
   ├ XxxService     @Service @Transactional
   ├ XxxMapper      @Mapper  ↔ resources/mapper/pm/XxxMapper.xml
   └ dto/           요청·응답 record
```

예시 구현: `common/code` (공통코드 조회) — Controller → Service → Mapper → XML 의 기준 모양.

## AS-IS → TO-BE 대응

| AS-IS | TO-BE |
|---|---|
| `command-pm.xml` 의 `<action path="/pm/xxx.do">` + `XxxCommand.method(ErpContext)` | `XxxController` 의 `@GetMapping`/`@PostMapping` |
| `ctx.getParam()` (`DataMap`) | 요청 DTO record (`@RequestBody` / `@ModelAttribute`) |
| `ctx.setResult()` + forward JSP / ajax JSON `{_status,_msg}` | `ApiResponse<T>` (`success`, `data`, `code`, `message`) |
| `XxxDao extends BaseDao` + iBatis `#param#` | `@Mapper` 인터페이스 + MyBatis `#{param}` |
| `BaseDao.queryForPage` (`pageNo`, `_startRow/_endRow`, `xxxCount`) | `PageQuery` 상속 + `OFFSET #{offset} ROWS FETCH NEXT #{size} ROWS ONLY` + 건수 쿼리 → `PageResponse<T>` |
| `sm.startTransaction()` … `commitTransaction()` | Service 메서드에 `@Transactional` |
| `throw new ErpException("PM.E002")` | `throw new BusinessException("PM.E002", "메시지")` |
| `<erp:codeSelect group="PM001"/>` | `GET /api/common/codes/PM001` |
| `isNotEmpty prepend="AND"` | `<where>` + `<if test="x != null and x != ''">` |
| Oracle `(+)` 외부조인 | ANSI `LEFT JOIN` (H2 에서도 돌도록) |

## 미정

- 로그인/세션: AS-IS 는 세션의 `UserInfo`(plantCd, userId) 를 모든 쿼리에 넣는다. 인증 방식이 정해지기 전까지 API 는 `plantCd` 를 파라미터로 받는다.
- `FN_CODE_NM` 같은 DB 함수는 local(H2) 에 없다. 코드명은 `CM_CODE` 조인으로 가져온다.
