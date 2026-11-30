TO-BE의 완성된 기준 구현을 읽고 "TO-BE 기준 패턴" 문서를 쓴다.
이 문서는 이후 JSP 화면 이관 작업마다 규칙으로 들어가, 새 코드가 기준 구현과 똑같은 모양이 되게 하는 데 쓰인다.

TO-BE 루트: {{tobe}}
결과 파일(이 파일 하나만 쓴다): {{tobe}}/.harness/tobe-pattern.md

기준 파일 (비어 있으면 아래 기준으로 TO-BE에서 찾는다)
{{reference}}
  - backend: @RestController 중 Service·Mapper·XML·DTO·Swagger가 모두 갖춰진 것
  - frontend: 쿼리 훅·mutation·스토어까지 연결된 페이지(있으면), shared/api 공통 클라이언트

작업 순서
1. 기준 Controller → Service(+Impl) → Mapper → Mapper XML → DTO → 공통 응답/예외 클래스까지 실제로 연다.
2. frontend 공통 API 클라이언트, 로직이 연결된 페이지(있으면)의 entities/features/pages 파일을 연다. 퍼블리싱만 된 페이지 1개도 열어 구조(더미 데이터 위치, 컴포넌트 분할)를 본다.
3. 아래 형식으로 .harness/tobe-pattern.md 를 쓴다. 다른 파일은 고치지 않는다.

형식
# TO-BE 기준 패턴
## 1. 기준 파일
- 역할별 실제 경로 (백틱)
## 2. Backend 뼈대
- Controller / Service / Mapper / Mapper XML / 요청 DTO / 응답 DTO 각각을 기준 코드에서 이름만 Xxx로 바꾼 **최소 뼈대 코드**
  (어노테이션·import·응답 래퍼·Swagger 표기·주석 스타일을 빠짐없이 유지)
## 3. Backend 규칙
- 패키지·파일 이름 규칙, URL 규칙, HTTP 메서드 선택, 로그인 사용자 얻는 법, 트랜잭션, 페이징, 예외·메시지, 날짜·금액 타입
## 4. Frontend 뼈대
- 공통 API 클라이언트 사용법, query 훅·쿼리 키·mutation·zustand 스토어의 최소 뼈대 코드 (기준이 없으면 "기준 없음"이라고 쓰고 비운다)
## 5. Frontend 규칙
- FSD 폴더 실제 사용 방식, 파일 이름 규칙, 응답 래퍼 벗기는 위치, 공통 다이얼로그·알림·공통코드 훅
- 퍼블리싱 파일 구조: 더미 데이터가 어디 있는지, 바인딩을 어디에 붙이면 되는지
## 6. 하지 말 것
- 기준 구현에서 보이는 금지·주의 사항 (쓰지 않는 라이브러리, 피하는 패턴)

규칙
- 기준 코드에 실제로 있는 것만 쓴다. 일반적인 Spring/React 관례로 채우지 않는다. 추측에는 (추정)을 붙인다.
- 길이 제한은 없다. 기준 코드에서 확인한 규칙은 빠뜨리지 않는다.
