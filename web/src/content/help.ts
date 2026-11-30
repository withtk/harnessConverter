// 입력 항목 옆 ? 툴팁 설명

export const HELP = {
asis: `이관할 레거시 프로젝트의 최상위 폴더입니다.
· 서버(server.mjs)가 실행 중인 컴퓨터 기준 경로로 입력합니다.
· 하네스는 이 폴더를 읽기만 합니다. 기본 프롬프트에 "수정 금지"가 들어 있습니다.
· JSP만이 아니라 Servlet·DAO·mapper·web.xml도 이 아래에 있어야 하네스가 함께 찾아 읽습니다.
· 스캔할 때 node_modules, target, build, .git 같은 폴더는 건너뜁니다.`,
scanDirs: `이관할 화면이 있는 폴더입니다. 예: apx3. 여러 개는 쉼표로 적고, 비우면 AS-IS 전체를 스캔합니다.
· 이름만 적으면(apx3) AS-IS 아래 어느 깊이든 그 이름의 폴더를 모두 찾습니다. 예: WebContent/apx3, WebContent/WEB-INF/jsp/apx3. 이름이 정확히 같은 폴더만 찾으므로 apx30은 걸리지 않습니다.
· 한 곳만 쓰려면 경로로 적습니다. 예: WebContent/apx3. AS-IS 안의 절대 경로도 됩니다.
· 찾은 폴더는 대상 파일 목록 위 "대상 폴더" 배지에 보입니다.
· AS-IS 루트는 프로젝트 전체로 두세요. 루트는 LLM이 읽을 수 있는 범위라서, 공통 Java·DAO·XML·include가 대상 폴더 밖에 있어도 찾아 읽습니다.
· 이관·학습 프롬프트에 찾은 대상 폴더와 "같은 이름 파일은 전체 경로로 구분하라"는 안내가 들어갑니다. AS-IS 분석은 이 폴더들의 화면에서 샘플 JSP를 고릅니다.`,

tobe: `변환 결과가 만들어질 폴더입니다. 없으면 실행할 때 자동으로 만듭니다.
· 기본 프롬프트는 이 아래에 backend/(Spring Boot)와 frontend/(React)를 만들도록 지시합니다.
· 이미 있는 파일은 덮어쓰지 말고 합치도록 지시합니다.
· 미리 git 저장소로 만들어 두면 파일마다 무엇이 바뀌었는지 추적하기 쉽습니다.`,
exts: `대상 파일 목록에 올릴 화면 파일의 확장자입니다. 기본값 .jsp 그대로 두면 됩니다.
· 분석 범위가 아니라 이관 단위를 정합니다. 목록의 파일 1개마다 하네스를 1번 실행합니다.
· 하네스는 이 파일에서 출발해 AS-IS 전체(include, Controller, Service, DAO, XML, SQL)를 직접 찾아 읽습니다.
· AS-IS 분석(프로필)도 확장자와 상관없이 프로젝트 전체를 봅니다.
· 화면이 JSP가 아닐 때만 바꿉니다. 예: .vm, .ftl, .xhtml. 쉼표로 여러 개를 적습니다.
· .jspf, .inc 같은 include 조각은 넣지 마세요. 조각마다 따로 이관 작업이 생깁니다.
· 바꾼 뒤에는 AS-IS 스캔을 다시 누르세요.`,
context: `모든 파일 작업에 공통으로 주는 프로젝트 배경 설명입니다.
· 적을 내용: 레거시 프레임워크·버전, 공통 레이아웃 위치, 인증·세션 방식, 업무 도메인, TO-BE에 이미 만든 공통 모듈.
· 전달 방식: Claude Code 프리셋은 --append-system-prompt로 시스템 프롬프트에 붙습니다.
· 실행 명령에 {{context}}가 없는 하네스는 각 프롬프트 맨 앞에 자동으로 붙습니다.
· 로컬 모델은 컨텍스트가 짧으니 핵심만 간결하게 적으세요.`,
rules: `생성 코드가 지켜야 할 코딩 규칙입니다. 프롬프트 템플릿의 {{rules}} 자리에 들어갑니다.
· 예: 응답 래퍼 형식, 패키지 구조, 네이밍, Lombok 사용 여부, 날짜 형식, 예외 처리 방식.
· "배경 설명"은 기본 컨텍스트에, "이렇게 만들어라"는 여기에 적으면 됩니다.
· 이 프로젝트의 docs/migration/rules/ 폴더 문서는 실행할 때마다 자동으로 들어갑니다. 여기에는 이번 작업에만 덧붙일 규칙을 적으세요.`,
summary: `실행에 쓰일 하네스·LLM·실행 옵션 요약입니다.
LLM은 Claude Code 설정에서 읽은 값입니다.
바꾸려면 오른쪽 위 ⚙ 설정을 여세요.
설정은 실행 버튼을 누르는 순간 기준으로 작업에 고정됩니다.`,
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
· 테스트(학습·이관 흐름): LLM 없이 형식에 맞는 가짜 학습 노트·프로필 개정안·라운드 요약을 씁니다. 코드 작성 모드에서는 프롬프트를 TO-BE/backend/<이름>.txt 로 저장하고, BE 단계면 가짜 Controller와 BE 인계 문서를, FE 단계면 가짜 화면 훅을 씁니다.
· 명령을 직접 고치면 "직접 입력"으로 바뀝니다.`,
command: `파일 하나마다 실행할 명령입니다. 셸을 거치지 않고 실행합니다.
· 인자는 공백으로 나누고, 공백이 들어간 값은 따옴표로 감쌉니다.
· 치환자: {{prompt}} {{context}} {{asis}} {{tobe}} {{file}} {{fileAbs}} {{name}} {{rules}} {{profile}} {{note}} {{reference}} {{screen}}, 코드 작성용 {{phase}}(be/fe) {{handoffPath}} {{handoff}}(FE), 학습용 {{notePath}} {{notes}} {{proposedPath}} {{summaryPath}} {{profilePath}} {{role}}(file/merge/migrate), {{harness}}(콘솔 폴더)
· 모르는 치환자는 빈 문자열로 바꾸고 실행 로그에 "알 수 없는 치환자" 경고를 남깁니다.
· 치환된 값은 인자 하나로 그대로 들어가므로 따옴표를 따로 붙이지 않아도 됩니다.
· 파이프나 && 같은 셸 문법이 필요하면 셸로 감싸세요: macOS·Linux는 /bin/sh -c '...', Windows는 cmd /c "...".
· Windows: npm 전역 설치 명령(claude.cmd 등)은 래퍼를 풀어 직접 실행하고, 역슬래시 경로(C:\\tools\\x.exe)를 그대로 쓸 수 있습니다. 명령줄이 Windows 한도(약 32,000자)를 넘으면 Claude Code는 프롬프트를 자동으로 stdin으로 넘깁니다.`,
stdin: `켜면 프롬프트를 명령 인자 대신 표준입력(stdin)으로 넘깁니다.
· 프롬프트가 아주 길거나, 하네스가 stdin 입력을 기대할 때 씁니다.
· Claude Code는 claude -p 뒤에 프롬프트 인자 없이 실행하면 stdin을 읽습니다.`,
cwd: `하네스를 실행할 작업 폴더입니다. 기본은 TO-BE입니다.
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
prompt: `코드 작성 BE 단계에서 파일마다 하네스에게 주는 지시입니다. 기본값은 docs/migration/prompts/migrate-be.md 입니다.
· backend를 만들고, FE 단계에 넘길 BE 인계 문서(API·타입·화면 동작)를 {{handoffPath}}(TO-BE/.harness/handoff/<JSP>.md)에 쓰게 합니다.
· 하네스 검사: 인계 문서가 이번 실행에서 쓰였는지, 섹션 ## 1.~## 5., 15,000자 이내, TO-BE에 실제로 있는 경로 1개 이상. 통과 못 하면 "검증 실패"
· {{note}}: 그 JSP의 학습 노트(TO-BE/.harness/learn/notes/<JSP>.md). 없으면 빈 문자열
· {{reference}}: 사이드바 "기준 구현" / {{screen}}: 화면 매핑에서 그 JSP 줄
· 템플릿에 {{note}} {{reference}} {{screen}} {{handoffPath}} 자리가 없는데 값이 있으면 프롬프트 끝에 붙입니다.
· {{file}} 등 치환자가 파일별 값으로 바뀝니다.
· 작업 순서, 생성할 파일 구조, 원본 보존 원칙을 여기에 적습니다.
· 프로젝트 배경은 왼쪽 "기본 컨텍스트"에, 코딩 규칙은 "공통 규칙"에 적으면 템플릿을 고치지 않고도 바꿀 수 있습니다.`,
fePrompt: `코드 작성 FE 단계에서 파일마다 하네스에게 주는 지시입니다. 기본값은 docs/migration/prompts/migrate-fe.md 입니다.
· "BE 확인"된 파일만 실행됩니다. {{handoff}}에 그 파일의 BE 인계 문서 내용(사람이 고친 것 포함)이 들어갑니다.
· backend는 읽기만 하게 합니다. 실행 후 backend/ 파일이 바뀌었으면 로그에 경고가 남습니다.
· 템플릿에 {{handoff}} {{note}} {{reference}} {{screen}} 자리가 없는데 값이 있으면 프롬프트 끝에 붙입니다.`,
phase: `코드 작성은 두 단계로 나눠 실행합니다. 선택은 이 브라우저에 저장됩니다.
· 1. BE: backend(Controller·Service·Mapper·DTO)와 BE 인계 문서를 씁니다. JSP 분석은 여기서 한 번 하고, 화면 동작까지 인계 문서에 남깁니다.
· 사람이 backend(컴파일·Swagger·호출)와 인계 문서를 확인·수정한 뒤 "BE 확인"을 누릅니다.
· 2. FE: BE 확인된 파일만 실행합니다. 인계 문서와 실제 backend 코드를 기준으로 퍼블리싱 화면에 로직·API를 연결합니다.
· 단계마다 프롬프트(⚙ 설정 › 프롬프트 템플릿)와 검증 명령(⚙ 설정 › 하네스 실행)이 따로입니다.`,
beConfirm: `선택한 파일 중 "BE 완료 · 확인 대기"인 파일을 확인 처리합니다. 확인된 파일만 FE를 실행할 수 있습니다.
· 누르기 전에 행의 단계 배지를 눌러 BE 인계 문서를 보고 고치세요. 고친 내용이 FE 실행 때 그대로 들어갑니다.
· BE를 다시 실행하면 확인이 풀립니다. "확인 취소"로 직접 풀 수도 있습니다.
· 기록: TO-BE/.harness/migrated.json`,
analyze: `AS-IS 코드를 분석해 "프레임워크 프로필"을 만듭니다. 프레임워크를 미리 알 필요가 없습니다.
· 1단계(코드): import·상속·메서드 모양·XML 종류·URL·자주 부르는 JS 함수를 세어 지문을 뽑습니다. 몇 초면 끝납니다.
· 2단계(하네스): 지문과 샘플 JSP를 실제로 따라가 보고 호출 흐름·의존성 찾는 법·TO-BE 대응표를 씁니다.
· 3단계(코드): 섹션 형식, 분량, 인용한 파일이 AS-IS에 실제로 있는지 검사합니다. 통과 못 하면 "검증 실패"입니다.
· 결과: 콘솔 폴더의 .profiles/<AS-IS 이름>-<해시>/asis-profile.md. AS-IS 경로로 찾으므로 TO-BE 저장소를 바꿔도 다시 분석할 필요가 없습니다.
· 분석에는 TO-BE가 필요 없습니다. 하네스는 그 프로필 폴더에서 실행되고 AS-IS는 읽기만 합니다.
· 직접 고쳐도 됩니다.`,
useProfile: `켜면 이관 실행마다 프로필을 하네스 컨텍스트에 자동으로 넣습니다(Claude Code는 시스템 프롬프트).
· 스킬처럼 모델이 골라 읽는 방식이 아니라 매번 강제로 들어갑니다. 로컬 모델에서도 확실히 적용됩니다.
· 프롬프트 템플릿에 {{profile}}을 직접 쓰면 그 자리에 넣고 컨텍스트에는 붙이지 않습니다.
· 프롬프트 내용은 작업을 시작할 때 고정됩니다.`,
analyzePrompt: `"AS-IS 분석" 때 하네스에게 주는 지시입니다. 실행 명령·LLM은 이관과 같은 것을 씁니다.
· {{fingerprint}}: 하네스가 자동으로 뽑은 지문 내용
· {{profilePath}}: 프로필을 써야 할 파일 경로 (콘솔 .profiles/…/asis-profile.md, 하네스 실행 위치 안)
· 섹션 제목(## 1. ~ ## 7.)을 바꾸면 검증에서 실패하니, 형식은 유지하고 지시만 보태세요.`,
mode: `작업 방식을 고릅니다. 선택은 이 브라우저에 저장됩니다.
· 학습: JSP 몇 개(권장 1~5, 최대 10)를 골라 파일별 학습 노트를 쓰고, 종합해서 프로필 개정안·라운드 요약을 만듭니다. 사람이 "학습 결과"에서 보고 승인하면 프로필이 바뀝니다. TO-BE에는 .harness/ 아래 문서만 씁니다.
· 코드 작성: 고른 JSP를 이관합니다. 1. BE(backend + 인계 문서) → BE 확인 → 2. FE(frontend) 순서로 나눠 실행합니다. 승인된 프로필 + 그 파일의 학습 노트가 자동으로 들어갑니다.
· 실행 중에도 바꿀 수 있지만, 동시에 한 작업만 돌리므로 실행 버튼은 작업이 끝날 때까지 잠깁니다.
· "학습"은 모델 학습이 아니라 분석 결과를 md로 저장해 다음 실행 프롬프트에 넣는 것입니다.`,
learnStatus: `이 TO-BE의 학습 기록(TO-BE/.harness/learn/) 요약입니다.
· 라운드: 지금까지 실행한 학습 라운드 수. 서버를 다시 켜도 rounds/*/round.json 에서 다시 읽습니다.
· 학습한 파일: 통과한 노트가 있는 JSP 수. 대상 파일 목록에 "학습됨 Rn" 배지로 보입니다.
· 승인 대기: 종합이 끝나 사람이 승인하거나 버려야 하는 라운드.`,
learnRounds: `학습 라운드 목록입니다(최신이 위). 누르면 라운드 팝업이 열립니다.
· 요약: 새로 알게 된 것·프로필 변경표·규칙 제안·다음 라운드 추천. 추천 JSP를 누르면 대상 파일에서 선택됩니다.
· 노트: 이번 라운드 노트. 프로필 변경: 지금 프로필 ↔ 개정안 줄 단위 비교. 검증: 노트·개정안·요약 검사 결과.
· 승인: 지금 프로필을 profile-history/r<이전>.md 로 옮기고 개정안으로 바꿉니다. 고쳐서 승인: 개정안을 고친 뒤 검증 통과 시 승인.
· 버리기: 라운드만 "버림". 노트는 남아 코드 작성 때 쓰입니다.
· 종합 실패면 노트는 그대로 두고 "종합만 다시 실행"할 수 있습니다.`,
fileFilter: `학습 상태·코드 작성 단계·조각 여부로 목록을 거릅니다.
· 미학습: 통과한 학습 노트가 없는 JSP
· 학습됨: 노트가 있는 JSP (배지의 Rn은 마지막으로 학습한 라운드)
· 이관됨(학습 모드): FE까지 끝난 JSP, 또는 단계를 나누기 전에 한 번에 이관한 JSP
· 코드 작성 모드 단계: BE 전 / 확인 대기(BE 완료) / FE 대기(BE 확인됨) / FE 완료. 기록은 TO-BE/.harness/migrated.json
· 단계 배지를 누르면 BE 인계 문서가 열립니다. "FE 다시"는 FE 뒤에 BE를 다시 실행한 파일입니다.
· 조각: 다른 JSP가 include(<%@ include %>, <jsp:include>, <c:import>)로 불러 쓰는 JSP. 화면이 아니라서 코드 작성 모드에서도 처음부터 선택하지 않습니다. 조각은 그것을 쓰는 화면을 이관할 때 함께 읽힙니다. 배지에 마우스를 올리면 불러 쓰는 JSP가 보입니다.
· Tiles·SiteMesh XML로만 연결된 레이아웃 JSP는 조각으로 잡히지 않습니다.`,
reference: `코드 작성 때 모방할 TO-BE 기준 구현 파일입니다. 한 줄에 "역할: 경로" 하나씩.
· 프롬프트의 {{reference}} 자리에 그대로 들어갑니다. 템플릿에 자리가 없으면 프롬프트 끝에 붙습니다.
· 비워 두면 규칙 "기준 구현"의 찾는 법대로 하네스가 찾습니다.`,
screenMap: `AS-IS JSP와 이미 퍼블리싱된 TO-BE 화면의 대응입니다. 한 줄에 하나: "JSP 경로 → 화면 경로" (→ => -> = 탭 공백 중 하나로 구분).
· 작업 중인 JSP에 해당하는 줄만 {{screen}} 자리에 들어갑니다(JSP 경로는 AS-IS 기준 상대 경로, 뒷부분만 써도 맞춰 줍니다).
· 해당 줄이 없으면 빈 문자열 — 규칙 "퍼블리싱 화면 찾기"대로 하네스가 찾습니다.`,
learnFilePrompt: `학습 모드에서 JSP 하나마다 주는 지시입니다. 기본값은 docs/migration/prompts/learn-file.md 입니다.
· {{notePath}}: 노트를 쓸 파일(TO-BE/.harness/learn/rounds/rN/notes/<JSP>.md). 통과하면 learn/notes/ 최신본으로 복사합니다.
· 하네스 검사: 섹션 ## 1.~## 8., 8,000자 경고·15,000자 실패, AS-IS 실제 경로 2개 이상, TO-BE의 .harness/ 밖 파일 변경 없음.
· Claude Code 명령이면 허용 도구를 Read,Glob,Grep,Write 로 줄여 실행합니다.`,
learnMergePrompt: `학습 라운드 마지막에 한 번 주는 종합 지시입니다. 기본값은 docs/migration/prompts/learn-merge.md 입니다.
· {{notes}}: 이번 라운드에서 통과한 노트 경로 목록 / {{profilePath}}: 라운드 시작 때 프로필 사본
· {{proposedPath}}: 프로필 개정안 (프로필과 같은 검증) / {{summaryPath}}: 라운드 요약 (섹션 ## 1.~## 6.)
· 파일별 노트가 하나도 통과하지 못하면 종합은 건너뜁니다.`,
} as const;

export type HelpKey = keyof typeof HELP;

/** 질문 팝업에 붙는 항목 이름 (툴팁에서 "이 항목 더 물어보기"를 누를 때) */
export const HELP_TITLES: Record<HelpKey, string> = {
  asis: 'AS-IS 프로젝트 루트',
  scanDirs: '스캔 대상 폴더',
  tobe: 'TO-BE 출력 루트',
  exts: '이관 단위 파일 (화면 파일 확장자)',
  context: '기본 컨텍스트 프롬프트',
  rules: '공통 규칙',
  summary: '실행 환경',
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
  prompt: '코드 작성 프롬프트 — BE',
  fePrompt: '코드 작성 프롬프트 — FE',
  phase: '코드 작성 단계 (BE | FE)',
  beConfirm: 'BE 확인',
  analyze: 'AS-IS 분석',
  useProfile: '이관 실행마다 프로필 포함',
  analyzePrompt: 'AS-IS 분석 프롬프트',
  mode: '학습 | 코드 작성 모드',
  learnStatus: '학습 현황',
  learnRounds: '학습 라운드 목록',
  fileFilter: '대상 파일 필터',
  reference: '기준 구현',
  screenMap: 'JSP → 퍼블리싱 화면 매핑',
  learnFilePrompt: '학습 프롬프트 — 파일별',
  learnMergePrompt: '학습 프롬프트 — 종합',
};
