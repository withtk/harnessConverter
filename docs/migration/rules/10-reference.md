# 기준 구현 (가장 먼저 읽는다)

TO-BE에 완성된 기준 구현이 있다. 새 코드는 이것을 **복사해서 이름과 내용만 바꾼 것처럼** 보여야 한다.
매 작업 시작 시 기준 파일을 Read 로 직접 연다. 기억이나 일반적인 Spring·React 관례로 대신하지 않는다.

## 기준 파일 찾기
1. 작업 지시의 **"기준 구현"** 항목에 경로가 있으면 그 파일들을 연다.
2. "TO-BE 기준 패턴"(기준 구현에서 뽑은 요약)이 규칙에 있으면 함께 본다. 실제 파일과 다르면 실제 파일이 우선이다.
3. 둘 다 없으면 TO-BE에서 직접 찾는다:
   - backend: `@RestController` 중 Service·Mapper·Mapper XML·DTO·Swagger 어노테이션이 모두 갖춰진 것. 후보가 여럿이면 가장 최근에 완성된 것 하나를 고르고, 고른 경로를 결과 요약에 적는다.
   - frontend: `shared/api` 의 공통 클라이언트, query/mutation 훅이 연결된 페이지(있으면).

## 기준에서 확인할 역할
| 구분 | 무엇을 본다 |
|---|---|
| Controller → Service(+Impl) → Mapper → Mapper XML → DTO | 한 기능의 사슬 전체 |
| 공통 응답 래퍼, 공통 예외 / ControllerAdvice | 성공·실패 응답 모양 |
| RFC 공통 클라이언트 | 있으면 사용법, 없으면 50-sap-rfc 규칙 |
| frontend 공통 API 클라이언트 | 요청 함수 작성법, 응답 래퍼 처리 |
| frontend 로직 완성 페이지 | 훅·스토어·파일 배치 |
| 공통 알림·확인 다이얼로그, 공통코드 훅 | 메시지·콤보 처리 |

## 따라 할 것 (기준 구현에서 직접 확인해서 그대로)
- 패키지·폴더 위치와 클래스·파일 이름 규칙(접미사, 대소문자)
- Controller: 클래스/메서드 어노테이션 종류와 순서, URL 작성법(prefix, 복수형, kebab/camel), HTTP 메서드 선택 기준
- 요청 받기: `@RequestBody` / `@ModelAttribute` / `@RequestParam` 중 기준이 쓰는 방식, 검증 어노테이션(`@Valid` 위치)
- 응답: 공통 래퍼 사용 여부, 성공/실패 코드·메시지 넣는 법, 목록·페이징 응답 모양
- 로그인 사용자 얻는 법(인자 리졸버, SecurityContext 등) — 기준과 같은 방식만 쓴다
- Service: 인터페이스+Impl 여부, `@Transactional` 위치·옵션
- Mapper: `@Mapper` 여부, 메서드 이름 규칙, XML namespace·id 규칙, resultType/resultMap 쓰는 법, 공통 SQL 조각(`<include refid>`) 사용
- DTO: record/class, Lombok 사용 여부, 날짜·금액 타입, null 처리
- Swagger: `@Tag` `@Operation` `@Parameter` `@Schema` 를 어디에 어떤 문구 형식으로 다는지
- 로그·주석 스타일

## 하지 말 것
- 기준 구현에 없는 새 라이브러리·새 공통 클래스·새 설정 파일 추가
- 기준과 다른 응답 형식, 다른 예외 처리 방식 섞기
- 기준 구현 파일 자체를 고치기 (필요하면 TODO로 남긴다)
