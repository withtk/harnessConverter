import { create } from 'zustand';
import type { AnalyzeInput, CodePhase, CreateJobInput, LearnInput, MergeInput } from '@/api/types';
import { storage } from '@/lib/storage';
import { toNumber } from '@/lib/format';
import { DEFAULT_ANALYZE_PROMPT, DEFAULT_BE_PROMPT, DEFAULT_FE_PROMPT, DEFAULT_LEARN_FILE_PROMPT, DEFAULT_LEARN_MERGE_PROMPT } from './defaultPrompt';
import { findPreset, type PresetId } from './presets';

/** 화면 입력값 전체 — 브라우저(localStorage 'jspharness.cfg')에 저장. 이전 HTML 버전과 같은 키·형태 */
export interface HarnessConfig {
  asis: string;
  tobe: string;
  exts: string;
  /** 스캔 대상 폴더 (AS-IS 기준, 쉼표 구분). 비우면 AS-IS 전체 */
  scanDirs: string;
  context: string;
  rules: string;
  /** 공통 규칙에 붙일 파일·폴더 */
  preset: PresetId;
  command: string;
  stdin: boolean;
  cwd: 'tobe' | 'asis';
  concurrency: number | string;
  timeoutMin: number | string;
  /** 코드 작성 BE 단계 검증 명령 (예전 이름 그대로) */
  verify: string;
  /** 코드 작성 FE 단계 검증 명령 */
  feVerify: string;
  /** 코드 작성 BE 단계 지시 (backend + 인계 문서) */
  bePrompt: string;
  /** 코드 작성 FE 단계 지시 (인계 문서·확인된 backend → frontend) */
  fePrompt: string;
  /** AS-IS 분석(프로필 작성) 지시 */
  analyzePrompt: string;
  /** 이관 실행마다 AS-IS 프로필(콘솔 .profiles/…/asis-profile.md)을 컨텍스트에 강제로 포함 */
  useProfile: boolean;
  /** JSP 분석: 파일별 분석 노트 지시 */
  learnFilePrompt: string;
  /** JSP 분석: 종합(프로필 개정안 + 분석 요약) 지시 */
  learnMergePrompt: string;
  /** 코드 작성: 기준 구현 (역할: 경로, 줄마다) → {{reference}} */
  reference: string;
  /** 코드 작성: JSP → 퍼블리싱 화면 매핑 (줄마다) → 그 JSP 줄만 {{screen}} */
  screenMap: string;
}

const harnessDefaults = () => {
  const p = findPreset('claude')!;
  return {
    preset: p.id, command: p.command, stdin: p.stdin, cwd: p.cwd, bePrompt: DEFAULT_BE_PROMPT, fePrompt: DEFAULT_FE_PROMPT, analyzePrompt: DEFAULT_ANALYZE_PROMPT,
    learnFilePrompt: DEFAULT_LEARN_FILE_PROMPT, learnMergePrompt: DEFAULT_LEARN_MERGE_PROMPT,
  };
};

/** 스캔 대상 폴더 기본값 — 사무실 AS-IS의 주 이관 대상 */
const DEFAULT_SCAN_DIRS = 'apx3';

const DEFAULTS: HarnessConfig = {
  asis: '', tobe: '', exts: '.jsp', scanDirs: DEFAULT_SCAN_DIRS, context: '', rules: '',
  ...harnessDefaults(),
  concurrency: 1, timeoutMin: 0, verify: '', feVerify: '', useProfile: true, reference: '', screenMap: '',
};

/** 이 칸이 생기기 전·직후에 저장된 설정은 비어 있으니 한 번만 기본값을 넣는다. 그 뒤에 직접 비운 것은 그대로 둔다 */
function scanDirsWithDefault(v: unknown): string {
  const s = String(v ?? '');
  if (storage.get('scanDirsDefaulted', false)) return s;
  storage.set('scanDirsDefaulted', true);
  return s.trim() ? s : DEFAULT_SCAN_DIRS;
}

/** 예전 기본 프롬프트의 글자 수 제한 문구 → 지금 문구. 저장된 프롬프트에 남아 있으면 바꾼다 (사용자가 고친 다른 부분은 그대로) */
const OLD_LENGTH_LINES: [string, string][] = [
  ['섹션 제목과 번호를 바꾸지 않는다. 15,000자 이내)', '섹션 제목과 번호를 바꾸지 않는다. FE 단계가 이 문서만 보고 화면을 만들 수 있게 빠짐없이 쓴다)'],
  ['- 12,000자 이내로 쓴다. 20,000자를 넘으면 실패로 처리한다.', '- 길이 제한은 없다. 같은 내용을 여러 섹션에 반복하지 말고, 대신 이관에 필요한 사실은 빠뜨리지 않는다.'],
  ['- 8,000자 이내.', '- 길이 제한은 없다. 프로필에 이미 있는 내용은 되풀이하지 말고, 이 화면에서 확인한 필드·조건·예외는 빠짐없이 적는다.'],
  ['   - 12,000자 이내. 넘치면 덜 중요한 예시·중복부터 줄인다', '   - 길이 제한은 없다. 같은 내용이 여러 곳에 있으면 한 곳으로 합치고, 노트에서 확인된 사실은 버리지 않는다'],
  ['같은 검증(섹션, 20,000자, 실제 경로 3개 이상)', '같은 검증(섹션, 실제 경로 3개 이상)'],
];
const dropLengthLimits = (p?: string) => p && OLD_LENGTH_LINES.reduce((s, [a, b]) => s.split(a).join(b), p);

function load(): HarnessConfig {
  const saved = storage.get<Partial<HarnessConfig> | null>('cfg', null);
  if (!saved) return DEFAULTS;
  // 예전 한 번에 이관하던 지시(prompt)는 BE·FE로 나뉘면서 쓰지 않는다 — 새 기본값으로 시작
  const { prompt: _old, ...rest } = saved as Partial<HarnessConfig> & { prompt?: string };
  const c = { ...DEFAULTS, ...rest };
  return {
    ...c,
    stdin: !!c.stdin,
    cwd: c.cwd === 'asis' ? 'asis' : 'tobe',
    preset: findPreset(c.preset) ? c.preset : 'custom',
    bePrompt: dropLengthLimits(c.bePrompt) || DEFAULT_BE_PROMPT,
    fePrompt: c.fePrompt || DEFAULT_FE_PROMPT,
    feVerify: String(c.feVerify ?? ''),
    analyzePrompt: dropLengthLimits(c.analyzePrompt) || DEFAULT_ANALYZE_PROMPT,
    learnFilePrompt: dropLengthLimits(c.learnFilePrompt) || DEFAULT_LEARN_FILE_PROMPT,
    learnMergePrompt: dropLengthLimits(c.learnMergePrompt) || DEFAULT_LEARN_MERGE_PROMPT,
    reference: String(c.reference ?? ''),
    screenMap: String(c.screenMap ?? ''),
    scanDirs: scanDirsWithDefault(c.scanDirs),
    useProfile: c.useProfile !== false,
    // 예전 기본값 30분은 느린 LLM 의 정상 작업까지 끊었다 — 그대로 두었던 값은 무제한으로
    timeoutMin: Number(c.timeoutMin) === 30 ? 0 : c.timeoutMin,
  };
}

interface ConfigState {
  cfg: HarnessConfig;
  update: (patch: Partial<HarnessConfig>) => void;
  /** 프리셋 고르기 — 명령·stdin·cwd 를 채운다 */
  applyPreset: (id: PresetId) => void;
  /** 명령을 직접 고치면 프리셋은 '직접 입력'으로 */
  editCommand: (command: string) => void;
  resetHarness: () => void;
}

export const useConfigStore = create<ConfigState>()(set => ({
  cfg: load(),
  update: patch => set(s => ({ cfg: { ...s.cfg, ...patch } })),
  applyPreset: id =>
    set(s => {
      const p = findPreset(id);
      if (!p || p.id === 'custom') return { cfg: { ...s.cfg, preset: id } };
      return { cfg: { ...s.cfg, preset: id, command: p.command, stdin: p.stdin, cwd: p.cwd } };
    }),
  editCommand: command => set(s => ({ cfg: { ...s.cfg, command, preset: 'custom' } })),
  resetHarness: () => set(s => ({ cfg: { ...s.cfg, ...harnessDefaults() } })),
}));

useConfigStore.subscribe(s => storage.set('cfg', s.cfg));

/** 입력 컴포넌트에 value/onChange 로 바로 펼칠 수 있는 바인딩 */
export function useConfigField<K extends keyof HarnessConfig>(key: K) {
  const value = useConfigStore(s => s.cfg[key]);
  const update = useConfigStore(s => s.update);
  return { value, onChange: (v: HarnessConfig[K]) => update({ [key]: v } as Partial<HarnessConfig>) };
}

/** 실행 옵션 숫자 정리 (입력칸이 비어 있을 수 있음) */
export const runOptions = (c: HarnessConfig) => ({
  concurrency: Math.min(8, Math.max(1, toNumber(c.concurrency, 1))),
  timeoutMin: Math.max(0, toNumber(c.timeoutMin, 0)),
});

/** 코드 작성: 단계마다 지시·검증 명령이 다르다 */
export const toJobInput = (c: HarnessConfig, files: string[], phase: CodePhase): CreateJobInput => ({
  asis: c.asis, tobe: c.tobe, command: c.command, stdin: c.stdin, cwd: c.cwd,
  phase, prompt: phase === 'fe' ? c.fePrompt : c.bePrompt, verify: phase === 'fe' ? c.feVerify : c.verify,
  rules: c.rules, scanDirs: c.scanDirs, context: c.context,
  ...runOptions(c),
  files,
  useProfile: c.useProfile,
  reference: c.reference,
  screenMap: c.screenMap,
});

/** 학습 라운드: 같은 하네스 명령, 프롬프트는 파일별·종합 두 개. 프로필은 지금처럼 {{context}}에 자동 포함 */
export const toLearnInput = (c: HarnessConfig, files: string[]): LearnInput => ({
  asis: c.asis, tobe: c.tobe, command: c.command, stdin: c.stdin, cwd: 'tobe',
  filePrompt: c.learnFilePrompt, mergePrompt: c.learnMergePrompt,
  rules: c.rules, scanDirs: c.scanDirs, context: c.context, verify: '',
  ...runOptions(c),
  files,
  useProfile: c.useProfile,
});

/** 종합만 다시 실행 */
export const toMergeInput = (c: HarnessConfig): MergeInput => {
  const { files: _f, filePrompt: _p, ...rest } = toLearnInput(c, []);
  return rest;
};

/** 분석은 같은 하네스로, 프롬프트만 분석용으로 */
export const toAnalyzeInput = (c: HarnessConfig): AnalyzeInput => ({
  asis: c.asis, tobe: c.tobe, command: c.command, stdin: c.stdin, cwd: c.cwd,
  prompt: c.analyzePrompt, rules: c.rules, scanDirs: c.scanDirs, context: c.context, verify: '',
  ...runOptions(c),
});

/* ---------- JSP → 퍼블리싱 화면 매핑 (한 줄에 하나: "JSP 경로 → 화면 경로") ---------- */
const SPLIT = /\s*(?:→|=>|->|=|\t)\s*|\s+/;
const norm = (p: string) => p.trim().replace(/\\/g, '/').replace(/^\/+/, '');
/** 서버와 같은 규칙: 왼쪽이 JSP 경로와 같거나 그 끝부분이면 그 줄 */
const lineMatches = (line: string, rel: string) => {
  const t = line.trim();
  if (!t || t.startsWith('#')) return false;
  const left = norm(t.split(SPLIT)[0] ?? '');
  const f = norm(rel);
  return !!left && (left === f || f.endsWith('/' + left));
};
/** 이 JSP 의 퍼블리싱 화면 경로 (없으면 빈 문자열) */
export function screenOf(map: string, rel: string): string {
  const line = map.split(/\r?\n/).find(l => lineMatches(l, rel));
  if (!line) return '';
  const t = line.trim();
  const m = t.match(/^\S+\s*(?:→|=>|->|=|\t)\s*(.+)$/) ?? t.match(/^\S+\s+(.+)$/);
  return m ? m[1].trim() : '';
}
/** 이 JSP 의 줄을 바꾼다. screen 이 비면 그 줄을 지운다 */
export function withScreen(map: string, rel: string, screen: string): string {
  const lines = map.split(/\r?\n/).filter(l => !lineMatches(l, rel));
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (screen.trim()) lines.push(`${norm(rel)} → ${norm(screen)}`);
  return lines.join('\n');
}
