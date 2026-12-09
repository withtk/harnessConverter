// 입력 항목 옆 ? 툴팁 설명

export const HELP = {
steps: `작업은 세 단계입니다. 위 단계를 누르면 목록이 그 단계에서 할 JSP로 바뀝니다.
· 1. 분석: JSP를 골라 include → 서버 호출 → SQL/RFC까지 따라가 분석 노트를 씁니다. 끝나면 노트들을 종합해 전체 구조 프로필 개정안을 만들고, "분석 기록"에서 승인합니다. 코드는 쓰지 않습니다.
· 2. BE 작성: TO-BE를 읽어 구조를 맞춘 backend 묶음(Controller·Service·Mapper·XML·DTO)과 BE 인계 문서·API 목록을 만듭니다. 사람이 "묶음 확인"에서 API마다 보고 API ID를 넣은 뒤 TO-BE에 삽입합니다.
· 3. FE 작성: BE 묶음을 삽입한 JSP의 frontend를 퍼블리싱 화면에 연결합니다.
· 행을 누르면 오른쪽에 그 JSP의 노트·인계 문서·상태가 보이고, 체크박스로 고른 것을 실행합니다.
· 기준 구현·퍼블리싱 화면처럼 단계마다 필요한 것은 실행할 때 팝업으로 묻습니다.`,
asis: `분석할 레거시 프로젝트의 최상위 폴더입니다. 헤더의 프로젝트 이름을 누르면 바꿀 수 있습니다.
· 서버(server.mjs)가 실행 중인 컴퓨터 기준 경로로 입력합니다.
· 하네스는 이 폴더를 읽기만 합니다. 기본 프롬프트에 "수정 금지"가 들어 있습니다.
· 분석 결과(노트·실행 기록·프로필)는 이 콘솔 안 .profiles/<AS-IS 이름>-<해시>/ 에 AS-IS별로 쌓입니다. 같은 AS-IS를 다시 고르면 지난 분석이 그대로 보입니다. 어느 폴더가 어느 AS-IS인지는 .profiles/index.json 에 적힙니다.
· JSP만이 아니라 Servlet·DAO·mapper·web.xml도 이 아래에 있어야 하네스가 함께 찾아 읽습니다.
· 스캔할 때 node_modules, target, build, .git 같은 폴더는 건너뜁니다.
· 예전에 열었던 경로는 칸 아래 "최근"에서 눌러 바로 고릅니다.`,
scanDirs: `분석·이관할 화면이 있는 폴더입니다. 예: apx3. 여러 개는 쉼표로 적고, 비우면 AS-IS 전체를 스캔합니다.
· 이름만 적으면(apx3) AS-IS 아래 어느 깊이든 그 이름의 폴더를 모두 찾습니다. 예: WebContent/apx3, WebContent/WEB-INF/jsp/apx3. 이름이 정확히 같은 폴더만 찾으므로 apx30은 걸리지 않습니다.
· 한 곳만 쓰려면 경로로 적습니다. 예: WebContent/apx3. AS-IS 안의 절대 경로도 됩니다.
· AS-IS 루트는 프로젝트 전체로 두세요. 루트는 LLM이 읽을 수 있는 범위라서, 공통 Java·DAO·XML·include가 이 폴더 밖에 있어도 찾아 읽습니다.
· 분석·이관 프롬프트에 이 폴더와 "같은 이름 파일은 전체 경로로 구분하라"는 안내가 들어갑니다. 전체 구조 분석은 이 폴더들의 화면에서 샘플 JSP를 고릅니다.`,

tobe: `BE·FE 작성 결과를 쓰는 폴더입니다. 분석만 할 때는 비워도 됩니다. 없으면 실행할 때 자동으로 만듭니다.
· BE 인계 문서는 .harness/screens/<JSP 경로>/handoff.md, 코드 작성 기록은 .harness/migrated.json 에 씁니다.
· 분석 노트는 여기가 아니라 콘솔 .profiles/<AS-IS별>/ 에 있습니다. 예전에 TO-BE에 둔 분석은 처음 열 때 그리로 옮깁니다.
· 코드는 이 아래 backend/(Spring Boot)와 frontend/(React)에 씁니다. 이미 있는 파일은 덮어쓰지 말고 합치도록 지시합니다.
· 미리 git 저장소로 만들어 두면 파일마다 무엇이 바뀌었는지 추적하기 쉽습니다.
· 예전에 열었던 경로는 칸 아래 "최근"에서 눌러 바로 고릅니다(× 는 목록에서만 뺌).`,
exts: `목록에 올릴 화면 파일의 확장자입니다. 기본값 .jsp 그대로 두면 됩니다.
· 분석 범위가 아니라 작업 단위를 정합니다. 목록의 파일 1개마다 하네스를 1번 실행합니다.
· 하네스는 이 파일에서 출발해 AS-IS 전체(include, Controller, Service, DAO, XML, SQL)를 직접 찾아 읽습니다.
· 화면이 JSP가 아닐 때만 바꿉니다. 예: .vm, .ftl, .xhtml. 쉼표로 여러 개를 적습니다.
· .jspf, .inc 같은 include 조각은 넣지 마세요. 조각마다 따로 작업이 생깁니다.
· 바꾼 뒤에는 헤더의 프로젝트 이름을 눌러 "열기"로 다시 스캔하세요.`,
context: `모든 파일 작업에 공통으로 주는 프로젝트 배경 설명입니다.
· 적을 내용: 레거시 프레임워크·버전, 공통 레이아웃 위치, 인증·세션 방식, 업무 도메인, TO-BE에 이미 만든 공통 모듈.
· 전달 방식: Claude Code 프리셋은 --append-system-prompt로 시스템 프롬프트에 붙습니다.
· 실행 명령에 {{context}}가 없는 하네스는 각 프롬프트 맨 앞에 자동으로 붙습니다.
· 로컬 모델은 컨텍스트가 짧으니 핵심만 간결하게 적으세요.`,
rules: `생성 코드가 지켜야 할 코딩 규칙입니다. 프롬프트 템플릿의 {{rules}} 자리에 들어갑니다.
· 예: 응답 래퍼 형식, 패키지 구조, 네이밍, Lombok 사용 여부, 날짜 형식, 예외 처리 방식.
· "배경 설명"은 기본 컨텍스트에, "이렇게 만들어라"는 여기에 적으면 됩니다.
· 이 프로젝트의 docs/migration/rules/ 폴더 문서는 실행할 때마다 자동으로 들어갑니다. 여기에는 이번 작업에만 덧붙일 규칙을 적으세요.`,
extraEnv: `하네스를 실행할 때 추가로 넣을 환경변수입니다. 한 줄에 KEY=VALUE 하나씩, #으로 시작하는 줄은 무시합니다.
· 서버 폴더의 .settings.json에 저장되고 git에서는 제외됩니다.
· 예: 프록시 설정, Java·Gradle 경로(JAVA_HOME), Aider·OpenCode용 키.
· Claude Code의 LLM은 여기보다 Claude Code settings 파일의 env가 우선합니다.`,
claudePath: `하네스가 실행할 claude 파일의 경로입니다. 비우면 서버를 띄운 셸의 PATH에서 claude를 찾습니다.
· fnm·nvm처럼 셸마다 PATH를 바꾸는 노드 관리자를 쓰면 서버가 claude를 못 찾거나 다른 버전을 잡을 수 있습니다. 그때 여기에 직접 지정합니다.
· fnm(Windows) 예: %APPDATA%\\fnm\\node-versions\\v22.x\\installation\\claude.cmd
· 폴더를 지정하면 그 안(또는 bin\\)의 claude를 찾아 저장합니다.
· 위치 확인: 명령 프롬프트에서 where claude, PowerShell에서 (Get-Command claude).Source
· 실행 명령 템플릿이 claude로 시작하면 이 경로로 바꿔 실행합니다. 서버 폴더의 .settings.json에 저장됩니다.`,
claudeLlm: `이 콘솔은 LLM을 고르지 않습니다. 하네스(Claude Code CLI)가 자기 설정대로 연결한 LLM을 그대로 씁니다.
· Claude Code는 실행 환경변수 위에 settings 파일의 env를 덮어씁니다(사용자 < 프로젝트 < 프로젝트 로컬 < 관리형).
· 프로젝트 설정은 하네스 실행 위치(기본 TO-BE)의 .claude/ 폴더에서 찾습니다.
· "실제 호출 테스트"는 claude -p를 한 번 실행해 Claude Code가 실제로 붙는 모델과 응답을 확인합니다.`,
preset: `파일마다 실행할 하네스(코딩 에이전트 CLI)의 미리 정해 둔 명령입니다.
· Claude Code: 권장. 로그를 읽기 쉽게 요약해서 보여 줍니다.
· Aider, OpenCode: 해당 CLI가 설치되어 있어야 합니다.
· 테스트: 하네스 없이 화면 흐름만 확인합니다. 프롬프트를 TO-BE에 텍스트 파일로 저장합니다.
· 테스트(분석·이관 흐름): LLM 없이 형식에 맞는 가짜 분석 노트·프로필 개정안·분석 요약을 씁니다. BE 단계면 가짜 Controller와 BE 인계 문서를, FE 단계면 가짜 화면 훅을 씁니다.
· 명령을 직접 고치면 "직접 입력"으로 바뀝니다.`,
command: `파일 하나마다 실행할 명령입니다. 셸을 거치지 않고 실행합니다.
· 인자는 공백으로 나누고, 공백이 들어간 값은 따옴표로 감쌉니다.
· 치환자: {{prompt}} {{context}} {{asis}} {{tobe}} {{file}} {{fileAbs}} {{name}} {{rules}} {{profile}} {{note}} {{reference}} {{screen}}, 코드 작성용 {{phase}}(be/fe) {{handoffPath}} {{handoff}}(FE), 분석용 {{notePath}} {{notes}} {{proposedPath}} {{summaryPath}} {{profilePath}} {{role}}(file/merge/migrate), {{harness}}(콘솔 폴더)
· 모르는 치환자는 빈 문자열로 바꾸고 실행 로그에 "알 수 없는 치환자" 경고를 남깁니다.
· 치환된 값은 인자 하나로 그대로 들어가므로 따옴표를 따로 붙이지 않아도 됩니다.
· 파이프나 && 같은 셸 문법이 필요하면 셸로 감싸세요: macOS·Linux는 /bin/sh -c '...', Windows는 cmd /c "...".
· Windows: npm 전역 설치 명령(claude.cmd 등)은 래퍼를 풀어 직접 실행하고, 역슬래시 경로(C:\\tools\\x.exe)를 그대로 쓸 수 있습니다. 명령줄이 Windows 한도(약 32,000자)를 넘으면 Claude Code는 프롬프트를 자동으로 stdin으로 넘깁니다.`,
stdin: `켜면 프롬프트를 명령 인자 대신 표준입력(stdin)으로 넘깁니다.
· 프롬프트가 아주 길거나, 하네스가 stdin 입력을 기대할 때 씁니다.
· Claude Code는 claude -p 뒤에 프롬프트 인자 없이 실행하면 stdin을 읽습니다.`,
cwd: `BE·FE 작성 때 하네스를 실행할 작업 폴더입니다. 기본은 TO-BE입니다. (분석은 늘 콘솔 .profiles/<AS-IS별>/ 에서 실행)
· Claude Code는 실행 폴더를 기준으로 파일을 씁니다.
· AS-IS 폴더 읽기 권한은 --add-dir {{asis}}로 따로 줍니다.`,
concurrency: `동시에 이관할 파일 수입니다(최대 8).
· 로컬 LLM이 GPU 하나면 1을 권장합니다. 동시에 돌리면 요청이 서로 기다려서 전체 시간이 비슷하거나 더 느립니다.
· 같은 공통 파일을 여러 태스크가 동시에 고치면 충돌할 수 있습니다.`,
timeoutMin: `파일 하나를 처리하는 최대 시간(분)입니다. 넘으면 하네스를 강제로 종료하고 "실패"로 표시합니다.
· 0이면 제한하지 않습니다(기본값). 느린 LLM도 끝까지 기다립니다.
· 무인으로 오래 돌릴 때 멈춘 태스크가 슬롯을 계속 잡는 게 걱정되면 넉넉하게(예: 120분) 거세요.`,
verify: `코드 작성 BE 단계에서 하네스가 정상 종료(exit 0)하고 BE 인계 문서 검사를 통과한 뒤 TO-BE 폴더에서 셸로 실행할 검증 명령입니다(macOS·Linux: /bin/sh, Windows: cmd.exe). 비우면 건너뜁니다.
· 이 명령이 실패하면 "검증 실패"로 표시되고, 이후 재시도할 수 있습니다.
· 예: cd backend && ./gradlew compileJava -q   (Windows: cd backend && gradlew.bat compileJava -q)`,
feVerify: `코드 작성 FE 단계에서 하네스가 정상 종료(exit 0)한 뒤 TO-BE 폴더에서 실행할 검증 명령입니다. 비우면 건너뜁니다.
· 예: cd frontend && npx tsc --noEmit   (또는 package.json 의 npm run typecheck)`,
prompt: `BE 작성 단계에서 파일마다 하네스에게 주는 지시입니다. 기본값은 docs/migration/prompts/migrate-be.md 입니다.
· TO-BE는 읽기만 하고, backend 묶음을 {{bundleDir}}에, BE 인계 문서를 {{handoffPath}}에, API 목록을 {{apisPath}}에 쓰게 합니다(모두 .profiles/<AS-IS별>/screens/<JSP>/be/bN/ 아래).
· 하네스 검사: TO-BE가 안 바뀌었는지, 묶음에 파일이 있는지, 인계 문서 섹션 ## 1.~## 5.와 근거 경로, API 목록 형식. 통과 못 하면 "검증 실패"
· 템플릿에 {{bundleDir}} {{apisPath}} 자리가 없으면(예전 템플릿) 안내를 프롬프트 끝에 붙입니다.
· {{note}}: 그 JSP의 가장 최근 분석 노트(.profiles/<AS-IS별>/screens/<JSP>/note-rN.md). 없으면 빈 문자열
· {{reference}}: 기준 구현 / {{screen}}: 그 JSP의 퍼블리싱 화면. 둘 다 실행 팝업에서 묻고, ⚙ 설정 › 컨텍스트·규칙에서도 고칩니다
· 템플릿에 {{note}} {{reference}} {{screen}} {{handoffPath}} 자리가 없는데 값이 있으면 프롬프트 끝에 붙입니다.
· 프로젝트 배경은 "기본 컨텍스트"에, 코딩 규칙은 "공통 규칙"에 적으면 템플릿을 고치지 않고도 바꿀 수 있습니다.`,
fePrompt: `코드 작성 FE 단계에서 파일마다 하네스에게 주는 지시입니다. 기본값은 docs/migration/prompts/migrate-fe.md 입니다.
· BE 묶음을 TO-BE에 삽입한 파일만 실행됩니다. {{handoff}}에 TO-BE에 들어간 BE 인계 문서 내용(사람이 고친 것 포함)이 들어갑니다.
· backend는 읽기만 하게 합니다. 실행 후 backend/ 파일이 바뀌었으면 로그에 경고가 남습니다.
· 템플릿에 {{handoff}} {{note}} {{reference}} {{screen}} 자리가 없는데 값이 있으면 프롬프트 끝에 붙입니다.`,
beConfirm: `BE 묶음을 확인하고 TO-BE에 삽입합니다. 삽입한 JSP만 FE를 실행할 수 있습니다.
· 오른쪽 상세의 "묶음 확인": API마다 코드를 보고 API ID(Swagger operationId)를 넣습니다. 파일마다 새 파일·수정(지금 TO-BE와 비교)·충돌을 봅니다.
· "TO-BE에 삽입": 충돌이 있으면 멈춥니다. 덮어쓴 원본은 묶음 backup/ 에 두고 "삽입 되돌리기"로 되돌립니다. 삽입 뒤 검증 명령을 TO-BE에서 돌립니다.
· BE를 다시 실행하면 새 묶음이 생기고 삽입 표시가 풀립니다. 묶음 이전 방식으로 BE를 한 파일은 "BE 확인"으로 넘깁니다.
· 기록: TO-BE/.harness/migrated.json`,
analyze: `AS-IS 전체를 분석해 "전체 구조 프로필"을 만듭니다. 프레임워크를 미리 알 필요가 없습니다.
· 1단계(코드): import·상속·메서드 모양·XML 종류·URL·자주 부르는 JS 함수를 세어 지문을 뽑습니다. 몇 초면 끝납니다.
· 2단계(하네스): 지문과 샘플 JSP를 실제로 따라가 보고 호출 흐름·의존성 찾는 법·TO-BE 대응표를 씁니다.
· 3단계(코드): 섹션 형식과 인용한 파일이 AS-IS에 실제로 있는지 검사합니다(길이로는 실패시키지 않습니다).
· 결과: 콘솔 폴더의 .profiles/<AS-IS 이름>-<해시>/asis-profile.md. AS-IS 경로로 찾으므로 TO-BE를 바꿔도 다시 분석할 필요가 없습니다.
· 이 프로필은 JSP 분석과 BE·FE 작성 때마다 들어가고, JSP 분석 결과를 종합해 고쳐 나갑니다(분석 기록에서 승인).
· 직접 고쳐도 됩니다.`,
useProfile: `켜면 분석·BE·FE 실행마다 전체 구조 프로필을 하네스 컨텍스트에 자동으로 넣습니다(Claude Code는 시스템 프롬프트).
· 스킬처럼 모델이 골라 읽는 방식이 아니라 매번 강제로 들어갑니다. 로컬 모델에서도 확실히 적용됩니다.
· 프롬프트 템플릿에 {{profile}}을 직접 쓰면 그 자리에 넣고 컨텍스트에는 붙이지 않습니다.`,
analyzePrompt: `"전체 구조 분석" 때 하네스에게 주는 지시입니다. 실행 명령·LLM은 다른 단계와 같은 것을 씁니다.
· {{fingerprint}}: 하네스가 자동으로 뽑은 지문 내용
· {{profilePath}}: 프로필을 써야 할 파일 경로 (콘솔 .profiles/…/asis-profile.md, 하네스 실행 위치 안)
· 섹션 제목(## 1. ~ ## 7.)을 바꾸면 검증에서 실패하니, 형식은 유지하고 지시만 보태세요.`,
learnRounds: `JSP 분석을 실행한 기록입니다(최신이 위). 한 번 실행 = 라운드 하나(R1, R2 …). 누르면 자세히 봅니다.
· 요약: 새로 알게 된 것·프로필 변경표·규칙 제안·다음에 분석할 JSP 추천. 추천 JSP를 누르면 목록에서 바로 선택됩니다.
· 노트: 그 라운드의 JSP별 분석 노트. 프로필 변경: 지금 프로필 ↔ 개정안 줄 단위 비교. 검증: 노트·개정안·요약 검사 결과.
· 승인: 지금 프로필을 profile-history/r<이전>.md 로 옮기고 개정안으로 바꿉니다. 고쳐서 승인: 개정안을 고친 뒤 검증 통과 시 승인.
· 버리기: 개정안만 버립니다. 분석 노트는 남아 BE·FE 작성 때 쓰입니다.
· 종합 실패면 노트는 그대로 두고 "종합만 다시 실행"할 수 있습니다.`,
fileFilter: `이 단계에서 볼 JSP를 거릅니다. 첫 번째(할 일)가 기본입니다.
· 분석: 미분석 / 분석됨(배지의 Rn은 마지막으로 분석한 라운드) / 전체 / 조각
· BE 작성: BE 전 / 확인 대기(BE 완료) / BE 확인됨 / 전체 / 조각
· FE 작성: FE 대기(BE 확인됨) / FE 완료 / BE 확인 대기 / 전체
· 할 일 목록에서는 include 조각을 뺍니다. 조각은 다른 JSP가 include(<%@ include %>, <jsp:include>, <c:import>)로 불러 쓰는 JSP라서, 그것을 쓰는 화면을 분석·이관할 때 함께 읽힙니다.
· Tiles·SiteMesh XML로만 연결된 레이아웃 JSP는 조각으로 잡히지 않습니다.`,
reference: `BE·FE 작성 때 모방할 TO-BE 기준 구현 파일입니다. 한 줄에 "역할: 경로" 하나씩.
· 비어 있으면 BE·FE 실행 팝업에서 묻습니다. 비운 채로 실행하면 규칙 "기준 구현"의 찾는 법대로 하네스가 찾습니다.
· 프롬프트의 {{reference}} 자리에 그대로 들어갑니다. 템플릿에 자리가 없으면 프롬프트 끝에 붙습니다.`,
screenMap: `AS-IS JSP와 이미 퍼블리싱된 TO-BE 화면의 대응 전체입니다. 한 줄에 하나: "JSP 경로 → 화면 경로".
· 보통은 여기서 직접 고치지 않아도 됩니다. BE·FE 실행 팝업과 오른쪽 상세의 "퍼블리싱 화면"에서 JSP마다 물어보고 이 목록에 저장합니다.
· 실행 팝업은 BE 인계 문서 4번 → 분석 노트 6번에서 찾은 후보로 빈칸을 미리 채웁니다.
· 작업 중인 JSP에 해당하는 줄만 {{screen}} 자리에 들어갑니다. 없으면 규칙 "퍼블리싱 화면 찾기"대로 하네스가 찾습니다.`,
learnFilePrompt: `JSP 분석 때 JSP 하나마다 주는 지시입니다. 기본값은 docs/migration/prompts/learn-file.md 입니다.
· {{notePath}}: 노트를 쓸 파일(.profiles/<AS-IS별>/screens/<JSP>/note-rN.md). 같은 JSP를 다시 분석하면 새 라운드 번호로 하나 더 생기고, 가장 최근에 통과한 것이 BE·FE 작성 때 쓰입니다.
· 하네스 검사: 섹션 ## 1.~## 8., AS-IS 실제 경로 2개 이상, AS-IS 파일 변경 없음.
· 분석은 콘솔 .profiles/<AS-IS별>/ 에서 실행합니다(노트를 쓰는 곳). 실행 기록은 같은 폴더 rounds/.
· Claude Code 명령이면 허용 도구를 Read,Glob,Grep,Write 로 줄여 실행합니다.`,
learnMergePrompt: `JSP 분석 마지막에 한 번 주는 종합 지시입니다. 기본값은 docs/migration/prompts/learn-merge.md 입니다.
· {{notes}}: 이번에 통과한 노트 경로 목록 / {{profilePath}}: 시작할 때 프로필 사본
· {{proposedPath}}: 프로필 개정안 (프로필과 같은 검증) / {{summaryPath}}: 분석 요약 (섹션 ## 1.~## 6.)
· 노트가 하나도 통과하지 못하면 종합은 건너뜁니다.`,
} as const;

export type HelpKey = keyof typeof HELP;

/** 질문 팝업에 붙는 항목 이름 (툴팁에서 "이 항목 더 물어보기"를 누를 때) */
export const HELP_TITLES: Record<HelpKey, string> = {
  steps: '작업 단계 (분석 → BE → FE)',
  asis: 'AS-IS 소스',
  scanDirs: '분석할 폴더',
  tobe: 'TO-BE',
  exts: '화면 파일 확장자',
  context: '기본 컨텍스트 프롬프트',
  rules: '공통 규칙',
  extraEnv: '추가 환경변수',
  claudePath: 'claude 실행 파일 경로',
  claudeLlm: 'LLM (Claude Code) 연결',
  preset: '하네스 프리셋',
  command: '실행 명령 템플릿',
  stdin: '프롬프트를 stdin으로 전달',
  cwd: '실행 위치 (cwd)',
  concurrency: '동시 실행 수',
  timeoutMin: '파일당 제한 시간',
  verify: 'BE 검증 명령',
  feVerify: 'FE 검증 명령',
  prompt: 'BE 작성 프롬프트',
  fePrompt: 'FE 작성 프롬프트',
  beConfirm: 'BE 묶음 확인·삽입',
  analyze: '전체 구조 분석',
  useProfile: '실행마다 프로필 포함',
  analyzePrompt: '전체 구조 분석 프롬프트',
  learnRounds: '분석 기록',
  fileFilter: '목록 필터',
  reference: '기준 구현',
  screenMap: 'JSP → 퍼블리싱 화면 매핑',
  learnFilePrompt: 'JSP 분석 프롬프트 — 파일별',
  learnMergePrompt: 'JSP 분석 프롬프트 — 종합',
};
