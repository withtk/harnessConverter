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
  /** 결과 파일 탭이 보는 폴더: 이관은 TO-BE, 분석은 콘솔의 프로필 폴더 (예전 작업 기록엔 없음) */
  outDir?: string;
  /** 학습 작업: 라운드 번호 (r1, r2 …) */
  round?: string;
  reference?: string;
  screenMap?: string;
  /** 코드 작성 단계 (예전 작업 기록엔 없음) */
  phase?: CodePhase;
}

export type JobKind = 'migrate' | 'analyze' | 'learn';
/** 코드 작성 단계: BE(backend + 인계 문서) → 사람 확인 → FE(frontend) */
export type CodePhase = 'be' | 'fe';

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

export interface FileEntry {
  rel: string;
  size: number;
  mtime: number;
  changed?: boolean;
  /** 이 파일을 include 하는 JSP (앞 5개). 있으면 화면이 아니라 조각으로 본다 */
  includedBy?: string[];
  includedCount?: number;
}

export interface WalkResult {
  files: FileEntry[];
  counts: Record<string, number>;
  total: number;
  truncated: boolean;
}

export interface ScanResult extends WalkResult {
  root: string;
  /** 이름(build·out·bin…) 때문에 건너뛴 폴더 중 대상 확장자 파일이 있는 곳 */
  skippedDirs?: { rel: string; count: number }[];
  /** 이번 스캔의 대상 폴더 (비었으면 AS-IS 전체) */
  scanDirs?: string[];
  /** 건너뛰는 이름이지만 이번에 포함해 스캔한 폴더 */
  includedDirs?: string[];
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

export interface CreateJobInput {
  asis: string;
  tobe: string;
  command: string;
  stdin: boolean;
  cwd: 'tobe' | 'asis';
  prompt: string;
  rules: string;
  /** 스캔 대상 폴더 (AS-IS 기준, 쉼표 구분). 프롬프트에 "주 대상 폴더" 안내로 들어간다 */
  scanDirs: string;
  context: string;
  verify: string;
  concurrency: number;
  timeoutMin: number;
  files: string[];
  useProfile: boolean;
  /** 코드 작성: {{reference}} (역할: 경로, 줄마다) */
  reference: string;
  /** 코드 작성: JSP → 퍼블리싱 화면 매핑. 작업 JSP에 해당하는 줄만 {{screen}} 으로 */
  screenMap: string;
  /** 코드 작성 단계. prompt·verify 는 이 단계의 것 */
  phase: CodePhase;
}

export type AnalyzeInput = Omit<CreateJobInput, 'files' | 'useProfile' | 'reference' | 'screenMap' | 'phase'>;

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

/** 콘솔 .profiles/<AS-IS별>/asis-profile.md 상태 (AS-IS 경로로 찾음) */
export interface ProfileInfo {
  exists: boolean;
  rel: string;
  path: string;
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
export type DocRoot = 'tobe' | 'analysis' | 'profile' | 'asis';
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
export type LearnInput = Omit<CreateJobInput, 'prompt' | 'reference' | 'screenMap' | 'phase'> & { filePrompt: string; mergePrompt: string };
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
export interface LearnStatus {
  rounds: number;
  pending: string[];
  running: string[];
  files: Record<string, { round: string; n: number }>;
  learned: number;
  /** FE까지 끝난 파일(또는 단계를 나누기 전 한 번에 이관한 파일) → 시각 */
  migrated: Record<string, number>;
  /** 이 AS-IS의 분석 결과 폴더 (콘솔 기준, 예: .profiles/asis-1a2b3c4d5e) */
  dir?: string;
  /** 코드 작성 단계별 기록 (TO-BE/.harness/migrated.json). 예전 서버면 없음 */
  code?: Record<string, CodeFileState>;
  asisMismatch: boolean;
}

/** 퍼블리싱 화면 후보와 출처 */
export interface ScreenHint {
  path: string;
  from: 'handoff' | 'note';
}

/** 파일 하나의 코드 작성 단계 (시각 ms). BE를 다시 하면 confirmed 는 지워진다 */
export interface CodeFileState {
  be?: number;
  /** 마지막 BE 묶음 번호 (b1…) */
  bundle?: string;
  /** TO-BE에 삽입한 묶음 번호 */
  inserted?: string;
  /** 삽입 시각 (FE를 실행할 수 있음) */
  confirmed?: number;
  fe?: number;
  /** 단계를 나누기 전 한 번에(BE+FE) 이관한 기록 */
  legacy?: number;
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
export interface ArchiveTobe { tobe: string; where: string; file: string; phase?: string; jobId: string; at: number }
export interface ArchiveView {
  exists: boolean;
  archive: Archive | null;
  desc: Record<string, ArchiveDesc>;
  tobe: Record<string, ArchiveTobe>;
}

/* ---------- BE 묶음 ---------- */
export type BundleStatus = 'ready' | 'inserted' | 'replaced' | 'failed' | 'stopped' | 'running' | string;
/** ok: 그대로 넣으면 됨 · same: TO-BE에 이미 같은 내용 · exists: 새 파일인데 TO-BE에 다른 내용 · changed: 생성 뒤 TO-BE 원본이 바뀜 · missing: 고칠 원본이 없음 */
export type BundleFileState = 'ok' | 'same' | 'exists' | 'changed' | 'missing';
export interface BundleSummary {
  id: string;
  n: number;
  file: string;
  tobe?: string;
  createdAt?: number;
  status: BundleStatus;
  files: { rel: string; kind: 'add' | 'modify' }[];
  inserted?: { at: number; tobe: string };
}
export interface BundleFile {
  rel: string;
  kind: 'add' | 'modify';
  content: string;
  /** 지금 TO-BE 내용 (없으면 null) */
  current: string | null;
  state: BundleFileState;
}
export interface BundleApi {
  index: number;
  method: string;
  path: string;
  summary?: string;
  controller: string;
  handler: string;
  request?: string;
  response?: string;
  asisUrl?: string;
  sql?: string;
  files?: string[];
  apiId: string;
  /** Controller 메서드 코드 (어노테이션 포함) */
  code: string;
}
export interface BundleDetail extends BundleSummary {
  target: string;
  files: BundleFile[];
  apis: BundleApi[];
  /** 분석 폴더(analysis 루트) 기준 인계 문서 경로 */
  handoffRel: string | null;
  conflicts: { rel: string; state: BundleFileState }[];
  undone?: { at: number; skipped: string[] };
}
export interface BundleInsertResult {
  ok: boolean;
  conflicts?: { rel: string; state: BundleFileState }[];
  inserted?: number;
  added?: number;
  replaced?: number;
  verify?: { cmd: string; code: number; ms: number; tail: string } | null;
}
