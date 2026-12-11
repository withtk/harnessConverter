import { create } from 'zustand';
import type { AnalyzeInput, LearnInput, MergeInput } from '@/api/types';
import { storage } from '@/lib/storage';
import { toNumber } from '@/lib/format';
import { DEFAULT_ANALYZE_PROMPT, DEFAULT_LEARN_FILE_PROMPT, DEFAULT_LEARN_MERGE_PROMPT } from './defaultPrompt';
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
  concurrency: number | string;
  timeoutMin: number | string;
  /** AS-IS 분석(프로필 작성) 지시 */
  analyzePrompt: string;
  /** JSP 분석마다 AS-IS 프로필(콘솔 .profiles/<이름>/<이름>-profile.md)을 컨텍스트에 강제로 포함 */
  useProfile: boolean;
  /** JSP 분석: 파일별 분석 노트 지시 */
  learnFilePrompt: string;
  /** JSP 분석: 종합(프로필 개정안 + 분석 요약) 지시 */
  learnMergePrompt: string;
}

const harnessDefaults = () => {
  const p = findPreset('claude')!;
  return {
    preset: p.id, command: p.command, stdin: p.stdin, analyzePrompt: DEFAULT_ANALYZE_PROMPT,
    learnFilePrompt: DEFAULT_LEARN_FILE_PROMPT, learnMergePrompt: DEFAULT_LEARN_MERGE_PROMPT,
  };
};

/** 스캔 대상 폴더 기본값 — 비움 = AS-IS 전체 (특정 프로젝트 폴더 이름을 기본으로 두지 않는다) */
const DEFAULT_SCAN_DIRS = '';

const DEFAULTS: HarnessConfig = {
  asis: '', tobe: '', exts: '', scanDirs: DEFAULT_SCAN_DIRS, context: '', rules: '',
  ...harnessDefaults(),
  concurrency: 1, timeoutMin: 0, useProfile: true,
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
  ['- 12,000자 이내로 쓴다. 20,000자를 넘으면 실패로 처리한다.', '- 길이 제한은 없다. 같은 내용을 여러 섹션에 반복하지 말고, 대신 이관에 필요한 사실은 빠뜨리지 않는다.'],
  ['- 8,000자 이내.', '- 길이 제한은 없다. 프로필에 이미 있는 내용은 되풀이하지 말고, 이 화면에서 확인한 필드·조건·예외는 빠짐없이 적는다.'],
  ['   - 12,000자 이내. 넘치면 덜 중요한 예시·중복부터 줄인다', '   - 길이 제한은 없다. 같은 내용이 여러 곳에 있으면 한 곳으로 합치고, 노트에서 확인된 사실은 버리지 않는다'],
  ['같은 검증(섹션, 20,000자, 실제 경로 3개 이상)', '같은 검증(섹션, 실제 경로 3개 이상)'],
];
const dropLengthLimits = (p?: string) => p && OLD_LENGTH_LINES.reduce((s, [a, b]) => s.split(a).join(b), p);

function load(): HarnessConfig {
  const saved = storage.get<Partial<HarnessConfig> | null>('cfg', null);
  if (!saved) return DEFAULTS;
  // 예전 코드 작성용 값(prompt·bePrompt·fePrompt·verify·feVerify·reference·screenMap·cwd)은 버린다
  const { prompt: _p, bePrompt: _b, fePrompt: _f, verify: _v, feVerify: _fv, reference: _r, screenMap: _s, cwd: _c, ...rest } =
    saved as Partial<HarnessConfig> & Record<'prompt' | 'bePrompt' | 'fePrompt' | 'verify' | 'feVerify' | 'reference' | 'screenMap' | 'cwd', unknown>;
  const c = { ...DEFAULTS, ...rest };
  // 예전 기본값(JSP 전용)을 그대로 두었던 설정은 한 번만 새 기본값으로: 확장자 .jsp → 자동, 분석 폴더 apx3 → 전체,
  // 손대지 않은 예전 기본 프로필 분석 프롬프트(JSP 전제) → 지금 기본값(프로젝트 종류를 가정하지 않음)
  if (!storage.get('jspDefaultsCleared', false)) {
    storage.set('jspDefaultsCleared', true);
    if (String(c.exts).trim() === '.jsp') c.exts = '';
    if (String(c.scanDirs).trim() === 'apx3') c.scanDirs = '';
  }
  if (/^레거시\(AS-IS\) 프로젝트를 분석해서 "AS-IS 프레임워크 프로필"을 쓴다\.\n이 프로필은 이후 JSP 화면을/.test(c.analyzePrompt ?? '')) c.analyzePrompt = DEFAULT_ANALYZE_PROMPT;
  return {
    ...c,
    stdin: !!c.stdin,
    preset: findPreset(c.preset) ? c.preset : 'custom',
    analyzePrompt: dropLengthLimits(c.analyzePrompt) || DEFAULT_ANALYZE_PROMPT,
    learnFilePrompt: dropLengthLimits(c.learnFilePrompt) || DEFAULT_LEARN_FILE_PROMPT,
    learnMergePrompt: dropLengthLimits(c.learnMergePrompt) || DEFAULT_LEARN_MERGE_PROMPT,
    scanDirs: scanDirsWithDefault(c.scanDirs),
    useProfile: c.useProfile !== false,
    // 예전 기본값 30분은 느린 LLM 의 정상 작업까지 끊었다 — 그대로 두었던 값은 무제한으로
    timeoutMin: Number(c.timeoutMin) === 30 ? 0 : c.timeoutMin,
  };
}

interface ConfigState {
  cfg: HarnessConfig;
  update: (patch: Partial<HarnessConfig>) => void;
  /** 프리셋 고르기 — 명령·stdin 을 채운다 */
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
      return { cfg: { ...s.cfg, preset: id, command: p.command, stdin: p.stdin } };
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

/** 학습 라운드: 같은 하네스 명령, 프롬프트는 파일별·종합 두 개. 프로필은 지금처럼 {{context}}에 자동 포함 */
export const toLearnInput = (c: HarnessConfig, files: string[]): LearnInput => ({
  asis: c.asis, tobe: c.tobe, command: c.command, stdin: c.stdin,
  filePrompt: c.learnFilePrompt, mergePrompt: c.learnMergePrompt,
  rules: c.rules, scanDirs: c.scanDirs, context: c.context,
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
  asis: c.asis, tobe: c.tobe, command: c.command, stdin: c.stdin,
  prompt: c.analyzePrompt, rules: c.rules, scanDirs: c.scanDirs, context: c.context,
  ...runOptions(c),
});
