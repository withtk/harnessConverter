import { eventSourceUrl, request } from './client';
import type {
  ArchiveDesc, ArchiveView,
  DocContent, DocRef, LearnInput, LearnRound, LearnStatus, MergeInput, RoundDetail,
  HelpAnswer, HelpAskInput,
  ClaudeLlmInfo, ClaudeTestResult, EstimateResult, JobKind, ConsoleSettings, AnalyzeInput, DirListing, FileContent,
  AsisKind, JobMeta, JobSummary, KindGuess, LogEntry, ProfileInfo, ProfileListItem, ScanResult, WalkResult,
} from './types';

const job = (id: string) => `/api/jobs/${encodeURIComponent(id)}`;
const q = (v: string) => encodeURIComponent(v);

export const harnessApi = {
  /** withFiles: 파일도 함께 (규칙 파일 고르기) */
  listDirs: (path: string, withFiles = false) => request<DirListing>(`/api/fs?path=${q(path)}${withFiles ? '&files=1' : ''}`),
  /** OS 기본 폴더 선택 창 (서버 컴퓨터에 뜬다). 취소하면 path: null */
  pickFolder: (init: string) => request<{ path: string | null }>('/api/fs/pick', { init }),
  /** 종류를 주면 그 종류로 기록하고 스캔한다(확장자도 종류대로). 안 주면 기록된 종류 */
  /** 종류(전공정·후공정)는 서버가 파일로 판별해 결과에 담아 준다 */
  scan: (asis: string, exts: string, scanDirs: string, includeDirs: string[] = []) =>
    request<ScanResult>('/api/scan', { asis, exts, scanDirs, includeDirs }),
  /** 프로젝트 팝업 "최근" 칩: 콘솔에 저장된 최근 경로 */
  recent: () => request<{ asis: string[]; tobe: string[] }>('/api/recent'),
  rememberRecent: (kind: 'asis' | 'tobe', paths: string[]) => request<{ asis: string[]; tobe: string[] }>('/api/recent', { kind, paths }),
  forgetRecent: (kind: 'asis' | 'tobe', path: string) => request<{ asis: string[]; tobe: string[] }>('/api/recent', { kind, forget: path }),
  /** 프로젝트 팝업: 이 경로의 종류 미리보기(파일로 판별) */
  kind: (asis: string) => request<KindGuess>(`/api/kind?asis=${q(asis)}`),

  getSettings: () => request<ConsoleSettings>('/api/settings'),
  saveSettings: (s: Partial<ConsoleSettings>) => request<ConsoleSettings>('/api/settings', s, 'PUT'),

  /** cwd: 하네스 실행 위치 — 프로젝트 settings 파일을 찾는 기준 */
  claudeLlm: (cwd: string) => request<ClaudeLlmInfo>(`/api/claude/llm?cwd=${q(cwd)}`),
  testClaude: (cwd: string) => request<ClaudeTestResult>('/api/claude/test', { cwd }),

  /** 예상 시간: 같은 종류·하네스(·LLM)로 지난번에 걸린 시간 */
  estimate: (p: { kind: Exclude<JobKind, 'migrate'>; command: string; llm: string }) =>
    request<EstimateResult>(`/api/estimate?kind=${p.kind}&command=${q(p.command)}&llm=${q(p.llm)}`),
  listJobs: () => request<JobSummary[]>('/api/jobs'),
  /** AS-IS 분석: 지문 추출 → 하네스가 프로필 작성 → 서버가 검증 */
  analyze: (input: AnalyzeInput) => request<JobMeta>('/api/analyze', input),
  profile: (asis: string, tobe: string) => request<ProfileInfo>(`/api/profile?asis=${q(asis)}&tobe=${q(tobe)}`),
  /** .profiles/<종류>/ 아래 프로젝트(AS-IS 폴더 이름)별 프로필·이력. kind 를 주면 그 종류만 */
  profiles: (kind?: AsisKind) => request<ProfileListItem[]>(`/api/profiles${kind ? `?kind=${kind}` : ''}`),
  /** 쌓인 이력 하나를 지금 프로필로 불러온다 (지금 것은 이력에 쌓임) */
  restoreProfile: (asis: string, file: string) => request<ProfileInfo>('/api/profile/restore', { asis, file }),
  fingerprint: (asis: string) => request<{ content: string }>(`/api/profile/fingerprint?asis=${q(asis)}`).then(r => r.content),
  stopJob: (id: string) => request<{ ok: true }>(`${job(id)}/stop`, {}),
  retryJob: (id: string, taskIds?: string[]) =>
    request<{ ok: true; count: number }>(`${job(id)}/retry`, taskIds ? { taskIds } : {}),
  taskLog: (id: string, tid: string) => request<LogEntry[]>(`${job(id)}/tasks/${q(tid)}/log`),
  tree: (id: string) => request<WalkResult>(`${job(id)}/tree`),
  file: (id: string, rel: string) => request<FileContent>(`${job(id)}/file?rel=${q(rel)}`),
  eventsUrl: (id: string) => eventSourceUrl(`${job(id)}/events`),

  /** 문서 팝업: md 문서 읽기·저장 (저장은 분석 노트·프로필 md 만) */
  doc: (ref: DocRef, tobe: string, asis: string) =>
    request<DocContent>(`/api/doc?root=${ref.root}&path=${q(ref.path)}&tobe=${q(tobe)}&asis=${q(asis)}`),
  saveDoc: (ref: DocRef, tobe: string, asis: string, content: string) =>
    request<DocContent>('/api/doc', { root: ref.root, path: ref.path, tobe, asis, content }, 'PUT'),

  /** 아카이브: 보기 / 다시 만들기(정적 추출) / 설명 고치기 (빈 문자열이면 지움) */
  archive: (asis: string, tobe: string) => request<ArchiveView>(`/api/archive?asis=${q(asis)}&tobe=${q(tobe)}`),
  buildArchive: (asis: string, tobe: string) => request<ArchiveView>('/api/archive/build', { asis, tobe }),
  saveArchiveDesc: (asis: string, key: string, desc: string) => request<Record<string, ArchiveDesc>>('/api/archive/desc', { asis, key, desc }, 'PUT'),

  /** 학습 라운드: 파일별 학습 + 종합 → 승인 대기. 결과는 콘솔 .profiles/<AS-IS별>/ (TO-BE는 읽기만 하는 참고, 없어도 됨) */
  learn: (input: LearnInput) => request<JobMeta>('/api/learn', input),
  rounds: (asis: string, tobe: string) => request<LearnRound[]>(`/api/learn/rounds?asis=${q(asis)}&tobe=${q(tobe)}`),
  round: (tobe: string, asis: string, id: string) => request<RoundDetail>(`/api/learn/rounds/${q(id)}?tobe=${q(tobe)}&asis=${q(asis)}`),
  learnStatus: (tobe: string, asis: string) => request<LearnStatus>(`/api/learn/status?tobe=${q(tobe)}&asis=${q(asis)}`),
  approveRound: (id: string, tobe: string, asis: string, text?: string) =>
    request<LearnRound>(`/api/learn/rounds/${q(id)}/approve`, { tobe, asis, ...(text != null && { text }) }),
  discardRound: (id: string, asis: string) => request<LearnRound>(`/api/learn/rounds/${q(id)}/discard`, { asis }),
  remerge: (id: string, input: MergeInput) => request<JobMeta>(`/api/learn/rounds/${q(id)}/merge`, input),

  /** 사용법 질문: README·docs 를 근거로 claude -p 가 답한다. signal 로 중지(서버가 프로세스를 끝냄) */
  askHelp: (input: HelpAskInput, signal?: AbortSignal) => request<HelpAnswer>('/api/help/ask', input, 'POST', signal),
};
