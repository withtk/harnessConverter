// server.mjs 가 주고받는 데이터 형태

export type TaskStatus = 'queued' | 'running' | 'done' | 'failed' | 'verify-failed' | 'stopped';
export type JobStatus = 'queued' | 'running' | 'done' | 'stopped';

export interface TaskMeta {
  id: string;
  file: string;
  /** 학습 작업에서만: 파일별 학습 / 종합 */
  role?: 'file' | 'merge';
  status: TaskStatus;
  startedAt?: number | null;
  endedAt?: number | null;
  exitCode?: number | null;
  verifyCode?: number | null;
  lines?: number;
  /** Claude Code stream-json 에서 읽은 토큰 사용량 (다른 하네스는 없음) */
  usage?: TokenUsage | null;
  /** 실행 중일 때 LLM이 지금 하는 일 (예: "Read /a/b.jsp", "생각 중") */
  activity?: string | null;
}

export interface TokenUsage {
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  /** LLM 호출 수 */
  turns: number;
  /** Claude Code 가 계산한 비용 (끝난 뒤) */
  costUsd?: number;
}

export interface JobConfig {
  asis: string;
  tobe: string;
  command: string;
  stdin: boolean;
  cwd: 'tobe' | 'asis';
  prompt: string;
  rules: string;
  context: string;
  verify: string;
  llm: string;
  concurrency: number;
  timeoutMin: number;
  kind?: JobKind;
  useProfile?: boolean;
  /** 작업 생성 시점에 포함한 프로필 요약 (본문은 서버에만) */
  profile?: { rel: string; chars: number; ok: boolean | null; asisMatches: boolean } | null;
  /** 결과 파일 탭이 보는 폴더: 콘솔의 AS-IS별 분석 폴더 (예전 작업 기록엔 없음) */
  outDir?: string;
  /** 학습 작업: 라운드 번호 (r1, r2 …) */
  round?: string;
  /** 예전 코드 작성 작업 기록에만 있음 */
  phase?: string;
}

/** migrate: 예전 코드 작성 작업 기록 (지금은 만들지 않음) */
export type JobKind = 'migrate' | 'analyze' | 'learn';

export interface JobMeta {
  id: string;
  createdAt: number;
  status: JobStatus;
  config: JobConfig;
  tasks: TaskMeta[];
}

/** 지난 실행 기록에서 뽑은 태스크 하나의 소요 시간 */
export interface EstimateStat {
  medianMs: number;
  minMs: number;
  maxMs: number;
  /** 근거가 된 기록 수 */
  n: number;
  /** '같은 하네스·LLM' | '같은 하네스' */
  basis: string;
}

/** 작업 종류별 예상: 학습은 파일별·종합 따로. 기록이 없으면 null */
export interface EstimateResult {
  file: EstimateStat | null;
  merge?: EstimateStat | null;
}

export interface JobSummary {
  id: string;
  createdAt: number;
  status: JobStatus;
  kind?: JobKind;
  count: number;
}

/** AS-IS 종류 — 둘뿐이고 섞이지 않는다. pre = 전공정(Vert.x, 레포 하나 = 프로젝트 하나), post = 후공정(JSP) */
export type AsisKind = 'pre' | 'post';
export const KIND_LABEL: Record<AsisKind, string> = { pre: '전공정', post: '후공정' };
export const KIND_TECH: Record<AsisKind, string> = { pre: 'Vert.x', post: 'JSP' };
/** 분석 노트 폴더 (.profiles/<종류>/<이름>/ 아래) */
export const KIND_NOTES_DIR: Record<AsisKind, string> = { pre: 'notes', post: 'screens' };

export interface FileEntry {
  rel: string;
  size: number;
  mtime: number;
  changed?: boolean;
  /** 이 파일을 include 하는 JSP (앞 5개). 있으면 화면이 아니라 조각으로 본다 */
  includedBy?: string[];
  includedCount?: number;
  /** 전공정: 이 소스의 진입점 등록문 수(라우트·EventBus 수신, 정규식으로 센 것) */
  entries?: number;
  /** 전공정: 컨트롤러(진입점) 소스 — 전공정 목록에는 이것만 온다 */
  entry?: boolean;
  /** 전공정: 컨트롤러로 본 까닭. route = 라우트·매핑·EventBus 등록문, name = …Controller.java, profile = 프로필 "8. 진입점 파일" */
  entryBy?: ('route' | 'name' | 'profile')[];
}

export interface WalkResult {
  files: FileEntry[];
  counts: Record<string, number>;
  total: number;
  truncated: boolean;
}

export interface ScanResult extends WalkResult {
  root: string;
  /** 이 AS-IS의 종류 (서버가 기록한 것) */
  kind: AsisKind;
  /** 이름(build·out·bin…) 때문에 건너뛴 폴더 중 대상 확장자 파일이 있는 곳 */
  skippedDirs?: { rel: string; count: number }[];
  /** 이번 스캔의 대상 폴더 (비었으면 AS-IS 전체) */
  scanDirs?: string[];
  /** 실제로 쓴 확장자 (전공정은 늘 .java, 후공정은 설정이 비었으면 .jsp) */
  exts?: string;
  /** 확장자를 비워 자동으로 정했는지 */
  autoExts?: boolean;
  /** 건너뛰는 이름이지만 이번에 포함해 스캔한 폴더 */
  includedDirs?: string[];
  /** 전공정: 컨트롤러를 하나도 못 찾았을 때만. 프로필이 없음(missing) / 프로필에 8번 목록이 없음(noEntries) */
  needProfile?: 'missing' | 'noEntries';
  /** 전공정: 레포 전체 .java 수 (목록에는 컨트롤러만) */
  javaFiles?: number;
  /** 전공정: 프로필 "8. 진입점 파일"의 소스 수. 프로필이 없으면 null */
  profileEntries?: number | null;
}

export interface DirListing {
  path: string;
  parent: string | null;
  dirs: string[];
  /** files=1 로 요청했을 때만 */
  files?: string[];
  /** 서버 OS 의 경로 구분자 ('/' 또는 '\') */
  sep?: string;
  /** Windows 서버일 때만: 있는 드라이브 (C:\, D:\ …) */
  drives?: string[];
  /** 서버 OS 의 기본 폴더 선택 창: Windows 탐색기 대화상자 / macOS Finder. 없으면 null */
  native?: 'explorer' | 'finder' | null;
}

export interface FileContent {
  rel: string;
  content: string;
}

export type LogStream = 'out' | 'err' | 'sys';

export interface LogEntry {
  s: LogStream;
  l: string;
  ts?: number;
}

export type JobEvent =
  | { type: 'snapshot'; job: JobMeta }
  | { type: 'job'; status: JobStatus }
  | { type: 'task'; task: TaskMeta }
  | { type: 'log'; tid: string; s: LogStream; l: string };

/** 콘솔 자체 설정 (서버 .settings.json) */
export interface ConsoleSettings {
  /** 하네스 실행 때 항상 넣는 환경변수 (KEY=VALUE 줄) */
  extraEnv: string;
  /** claude 실행 파일 경로. 비우면 PATH 의 claude */
  claudePath: string;
}

export interface CheckResult {
  ok: boolean | null;
  text: string;
}

/** Claude Code 가 쓰게 될 LLM — 환경변수와 settings 파일에서 읽은 값 */
export interface ClaudeLlmInfo {
  cwd: string;
  /** 'Anthropic' | 'Amazon Bedrock' | 'Google Vertex AI' | Base URL */
  provider: string;
  model: string;
  /** 설정에 모델이 없을 때 Claude Code 가 실제로 붙는 모델 (claude -p init 에서 읽음) */
  resolvedModel: string | null;
  auth: string;
  summary: string;
  items: { key: string; label: string; value: string; source: string }[];
  files: { scope: string; path: string; exists: boolean; error?: string }[];
  cli: CheckResult;
  claude: ClaudePathInfo;
}

/** 실행되는 claude 위치 */
export interface ClaudePathInfo {
  /** 설정에 지정한 경로 ('' 이면 PATH 의 claude) */
  configured: string;
  /** 실제로 실행되는 파일 (못 찾으면 null) */
  used: string | null;
  /** PATH·네이티브 설치·npm 전역·fnm·nvm 에서 찾은 claude */
  candidates: string[];
}

/** claude -p 를 실제로 한 번 돌린 결과 */
export interface ClaudeTestResult {
  ok: boolean;
  model: string | null;
  apiKeySource: string | null;
  text: string;
  ms: number;
}

/** 작업 입력 공통. TO-BE는 비워도 된다(분석이 읽기만 하는 참고) */
interface JobInputBase {
  asis: string;
  /** 프로젝트 종류 — 결과 폴더·규칙·노트 형식이 이것으로 정해진다 */
  asisKind: AsisKind;
  tobe: string;
  command: string;
  stdin: boolean;
  rules: string;
  /** 스캔 대상 폴더 (AS-IS 기준, 쉼표 구분). 프롬프트에 "주 대상 폴더" 안내로 들어간다 */
  scanDirs: string;
  context: string;
  concurrency: number;
  timeoutMin: number;
}

export type AnalyzeInput = JobInputBase & { prompt: string };

export interface ProfileValidation {
  ok: boolean;
  errors: string[];
  warnings: string[];
  cited: number;
  found: number;
  chars: number;
  /** 대략의 토큰 수 (정보용 — 길이로는 실패·경고하지 않는다) */
  tokens?: number;
}

/** 콘솔 .profiles/<AS-IS 폴더 이름>/<이름>-profile.md 상태 (AS-IS 폴더 이름으로 찾음) */
export interface ProfileInfo {
  kind: AsisKind;
  exists: boolean;
  rel: string;
  path: string;
  /** AS-IS 폴더 이름 = .profiles/ 아래 폴더 이름 */
  name: string;
  /** 프로필 파일 이름 (<이름>-profile.md) */
  file: string;
  /** 지문 파일 이름 (<이름>-fingerprint.md) */
  fpFile: string;
  fingerprint: boolean;
  meta: { asis: string; createdAt: number; jobId: string; llm: string; validation: ProfileValidation } | null;
  text?: string;
  updatedAt?: number;
  asisMatches?: boolean;
  validation?: ProfileValidation | null;
  /** 예전 위치(TO-BE/.harness/)에서 이번에 가져왔으면 그 경로 */
  importedFrom?: string;
}

/* ---------- 문서 팝업 ---------- */
/** tobe: TO-BE 아래(.harness/) · analysis: 콘솔 .profiles/<AS-IS별>/(분석 노트·라운드) · profile: 콘솔 .profiles/<AS-IS별>/ · asis: AS-IS 파일 · file: 규칙 파일 절대 경로 */
/** profiles: 콘솔 .profiles/ 전체 (다른 프로젝트 프로필·이력 — 읽기 전용) */
export type DocRoot = 'tobe' | 'analysis' | 'profile' | 'profiles' | 'asis';
export interface DocRef {
  root: DocRoot;
  path: string;
  title?: string;
}
export interface DocContent {
  root: DocRoot;
  path: string;
  abs: string;
  title: string;
  content: string;
  mtime: number;
  size: number;
  editable: boolean;
  /** 본문 백틱 경로 중 AS-IS에 실제로 있는 것 */
  asisLinks: string[];
}

/* ---------- JSP 분석 (라운드) ---------- */
export type LearnInput = JobInputBase & { files: string[]; useProfile: boolean; filePrompt: string; mergePrompt: string };
export type MergeInput = Omit<LearnInput, 'files' | 'filePrompt'>;

export type RoundStatus = 'running' | 'pending' | 'approved' | 'discarded' | 'merge-failed' | 'failed';
export interface RoundNote {
  file: string;
  ok: boolean | null;
  status?: TaskStatus;
  validation?: ProfileValidation | null;
  at?: number;
}
export interface LearnRound {
  id: string;
  n: number;
  status: RoundStatus;
  files: string[];
  createdAt: number;
  updatedAt?: number;
  endedAt?: number;
  approvedAt?: number;
  asis: string;
  tobe: string;
  jobId: string;
  jobs?: string[];
  notes: RoundNote[];
  base: { hash: string; chars: number; rel?: string } | null;
  merge?: { ok: boolean; proposed: ProfileValidation; summary: ProfileValidation; at: number; outside: boolean };
  interrupted?: boolean;
  edited?: boolean;
  historyPath?: string | null;
}
export interface RoundDetail {
  round: LearnRound;
  docs: { summary: string | null; proposed: string | null; base: string | null; notes: (RoundNote & { rel: string })[] };
  proposedText: string | null;
  currentProfile: string | null;
  /** 라운드 시작 때 프로필 사본 */
  baseText: string | null;
  profileRel: string;
  validation: { proposed: ProfileValidation | null; summary: ProfileValidation | null };
  recommend: string[];
  profileChanged: boolean;
}
/** 분석 노트 요지 — 서버가 노트에서 뽑은 것 (LLM 없음) */
export interface NoteDigest {
  /** 1. 요약 첫 줄 */
  summary: string;
  /** 서버 호출(후공정 3번)·진입점(전공정 2번) 표의 URL·경로. trigger = 후공정 트리거 칸 */
  apis: { api: string; trigger: string }[];
  /** 호출 사슬(4번)의 파일 — 컨트롤러·서비스·DAO 등 비즈니스 로직 */
  logic: string[];
  /** 데이터(후공정 5번, 전공정 6번)의 파일 — SQL 매퍼·외부 연동 */
  data: string[];
  /** TO-BE 설계안의 API 목록 (후공정 6번 · 전공정 7번 표) */
  tobe: TobeApi[];
  /** TO-BE 설계안의 API 행 수 */
  tobeApis: number;
}

/** TO-BE DTO 표의 한 줄 */
export interface DtoField { field: string; type: string; required: string; desc: string }
/** TO-BE 설계안 API 한 줄: 요청·응답 DTO(설계안의 DTO 표에서 이름으로 찾음)와 쿼리(출처 칸의 SQL ID → 매퍼 원문) */
export interface TobeApi {
  method: string;
  path: string;
  name: string;
  /** 요청·응답 DTO 칸 글 그대로 */
  req: string;
  res: string;
  reqDto: { name: string; fields: DtoField[] } | null;
  resDto: { name: string; fields: DtoField[] } | null;
  source: string;
  /** SQL ID마다: 노트 데이터 섹션의 그 줄, 매퍼 위치, 매퍼에서 찾은 원문(<include> 펼침) */
  sql: { id: string; note: string; path: string; line: number; text?: string }[];
}

export interface LearnStatus {
  rounds: number;
  pending: string[];
  running: string[];
  files: Record<string, { round: string; n: number; digest?: NoteDigest }>;
  learned: number;
  /** 이 AS-IS의 분석 결과 폴더 (콘솔 기준, 예: .profiles/asis-1a2b3c4d5e) */
  dir?: string;
  asisMismatch: boolean;
}

/** 사용법 질문 팝업 */
export interface HelpTopic {
  /** 툴팁 도움말 키 (content/help.ts) */
  key: string;
  label: string;
  text: string;
}
export interface HelpMessage {
  role: 'user' | 'assistant';
  text: string;
}
export interface HelpAskInput {
  question: string;
  history: HelpMessage[];
  topic?: HelpTopic;
}
export interface HelpAnswer {
  answer: string;
  ok: boolean;
  model: string | null;
  ms: number;
}

/* ---------- 아카이브: 여러 화면이 같이 쓰는 API·SQL·RFC·JS 함수 (서버 archive.mjs 가 정적으로 뽑음) ---------- */
export interface SrcLoc { file: string; line: number }
export interface ArchiveCall extends SrcLoc { cls: string; method: string; depth?: number }
export type ParamSource = 'code' | 'sql' | 'caller' | 'form';
export interface ArchiveCaller extends SrcLoc {
  /** 그 자리를 감싼 JS 함수 */
  fn: string;
  /** 부르는 방법: gfnAjax · gfnSubmit · link · location … */
  via: string;
  /** 호출자가 보내는 키 (객체 리터럴·쿼리 문자열) */
  keys: string[];
  form: boolean;
}
export interface ArchiveApi {
  key: string;
  source: 'xml' | 'spring' | 'servlet';
  /** ajax | forward | redirect | '' */
  type: string;
  httpMethod: string;
  menuId: string;
  mapping: SrcLoc;
  handler: ArchiveCall | null;
  handlerMissing: string;
  forward: string;
  /** forward 를 AS-IS 파일로 찾은 것 */
  view: string | null;
  redirect: string;
  params: { name: string; from: ParamSource[]; serverSet?: boolean }[];
  /** 폼 전송 화면의 폼 필드 중 코드·SQL 에 안 보이는 것 (참고) */
  formFields: string[];
  results: string[];
  messages: string[];
  errors: string[];
  sqls: string[];
  rfcs: string[];
  calls: ArchiveCall[];
  tx: boolean;
  callers: ArchiveCaller[];
  /** 이 API 를 부르거나 이 API 가 보여 주는 화면 */
  jsps: string[];
}
export interface ArchiveSql extends SrcLoc {
  key: string;
  ns: string;
  id: string;
  kind: string;
  paramType: string;
  resultType: string;
  params: string[];
  tables: string[];
  text: string;
  usedBy: ArchiveCall[];
  apis: string[];
  jsps: string[];
}
export interface ArchiveRfcCall extends ArchiveCall {
  imports: string[];
  structures: Record<string, string[]>;
  tablesIn: string[];
  tablesOut: string[];
  exports: string[];
  exportStructures: string[];
  /** 공통 Import(setCommon 등) 사용 */
  common: boolean;
}
export interface ArchiveRfc {
  name: string;
  calls: ArchiveRfcCall[];
  apis: string[];
  jsps: string[];
}
export interface ArchiveJs {
  name: string;
  scope: 'common' | 'page';
  defs: (SrcLoc & { sig: string })[];
  /** 같은 이름 정의가 여럿이고 본문도 모두 같음 → 공통화 후보 */
  sameBody: boolean;
  variants: number;
  callers: (SrcLoc & { fn: string })[];
  apis: string[];
  jsps: string[];
}
export interface Archive {
  version: number;
  asis: string;
  builtAt: number;
  ms: number;
  stats: { files: number; java: number; apis: number; sqls: number; rfcs: number; js: number; jsps: number; truncated: boolean };
  apis: ArchiveApi[];
  sqls: ArchiveSql[];
  rfcs: ArchiveRfc[];
  js: ArchiveJs[];
  jsp: Record<string, { apis: string[]; js: string[]; forms: string[]; screenOf?: string[] }>;
}
/** 키: api:/pm/x.do · sql:ns.id · rfc:Z_X · js:gfnAjax */
export interface ArchiveDesc { desc: string; params?: Record<string, string>; by: 'llm' | 'user'; round?: string; at: number }
export interface ArchiveView {
  exists: boolean;
  archive: Archive | null;
  desc: Record<string, ArchiveDesc>;
}

/** 프로필 목록 (.profiles/ 아래 프로젝트마다) — 경로는 root 'profiles' 기준 */
export interface ProfileFile { path: string; file: string; mtime: number; size: number }
export interface ProfileListItem {
  kind: AsisKind;
  name: string;
  /** 이 이름으로 열었던 AS-IS 경로들 (최근 것부터) */
  paths: string[];
  profile: (ProfileFile & { ok: boolean | null }) | null;
  /** profile-history/ 에 쌓인 이전 프로필 (최근 것부터) */
  history: ProfileFile[];
  /** 파일별 분석 노트가 있는지 */
  notes: boolean;
}

/** 프로젝트 팝업: 하네스가 파일로 판별한 종류(판별이 안 되면 예전에 기록한 것) */
export interface KindGuess {
  kind: AsisKind | null;
  /** 예전에 이 경로를 연 종류(없으면 null) */
  saved: AsisKind | null;
  detected: AsisKind | null;
  evidence: string;
}
