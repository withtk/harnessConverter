import { create } from 'zustand';
import type { AnalyzeInput, AsisKind, LearnInput, MergeInput } from '@/api/types';
import { storage } from '@/lib/storage';
import { toNumber } from '@/lib/format';
import { DEFAULT_PROMPTS, defaultPrompts, type KindPrompts } from './defaultPrompt';
import { findPreset, type PresetId } from './presets';

/** 화면 입력값 전체 — 브라우저(localStorage 'jspharness.cfg')에 저장. 이전 HTML 버전과 같은 키·형태 */
export interface HarnessConfig {
  asis: string;
  /** 지금 연 AS-IS의 종류 (프로젝트 팝업에서 고름). 비었으면 아직 안 고름 */
  kind: AsisKind | '';
  tobe: string;
  exts: string;
  /** 스캔 대상 폴더 (AS-IS 기준, 쉼표 구분). 비우면 AS-IS 전체 */
  scanDirs: string;
  /** 공통 규칙에 붙일 파일·폴더 */
  preset: PresetId;
  command: string;
  stdin: boolean;
  concurrency: number | string;
  timeoutMin: number | string;
  /** 종류별 입력: 프롬프트(전체 구조 분석 · 파일별 분석 · 종합)와 기본 컨텍스트·덧붙일 규칙. 전공정과 후공정은 따로 */
  prompts: Record<AsisKind, KindPrompts>;
  /** 파일 분석마다 AS-IS 프로필(콘솔 .profiles/<종류>/<이름>/<이름>-profile.md)을 컨텍스트에 강제로 포함 */
  useProfile: boolean;
}

const harnessDefaults = () => {
  const p = findPreset('claude')!;
  return {
    preset: p.id, command: p.command, stdin: p.stdin, prompts: defaultPrompts(),
  };
};

/** 스캔 대상 폴더 기본값 — 비움 = AS-IS 전체 (특정 프로젝트 폴더 이름을 기본으로 두지 않는다) */
const DEFAULT_SCAN_DIRS = '';

const DEFAULTS: HarnessConfig = {
  asis: '', kind: '', tobe: '', exts: '', scanDirs: DEFAULT_SCAN_DIRS,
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

/** 예전 기본 프롬프트(종류 구분 전, 손대지 않은 것)의 해시 — 이것과 같으면 새 기본값으로 바꾼다 */
const OLD_DEFAULT_HASHES = new Set(['c481afe0', '7801ffdc', '39054e5b']);
/** 손대지 않은 예전 기본 프롬프트 (종류별) — 새 기본값으로 바꾼다. 전공정: 8. 진입점 파일 섹션이 없던 분석·종합, 8번만 목록이 되던 분석 */
const OLD_KIND_DEFAULT_HASHES = new Set(['6eddc0a9', 'fd5aecdb', 'c7c7f735']);
const fnv = (s: string) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(16); };

type Saved = Partial<HarnessConfig> & Partial<Record<'analyzePrompt' | 'learnFilePrompt' | 'learnMergePrompt' | 'context' | 'rules', string>>;
/** 종류 구분 전에 저장한 프롬프트 하나씩 → 후공정 프롬프트로. 손대지 않은 예전 기본값이면 새 기본값 */
function migratePrompts(saved: Saved): Record<AsisKind, KindPrompts> {
  const out = defaultPrompts();
  const keep = (v: string | undefined, fallback: string) => {
    const t = dropLengthLimits(v);
    if (!t?.trim() || OLD_DEFAULT_HASHES.has(fnv(t))) return fallback;
    if (/^레거시\(AS-IS\) 프로젝트를 분석해서 "AS-IS 프레임워크 프로필"을 쓴다\./.test(t)) return fallback; // 예전 기본 분석 프롬프트
    return t;
  };
  const pick = (v: string | undefined, fallback: string) => (!v?.trim() || OLD_KIND_DEFAULT_HASHES.has(fnv(v)) ? fallback : v);
  if (saved.prompts) {
    for (const k of ['pre', 'post'] as const) {
      const p = saved.prompts[k];
      if (p) out[k] = {
        analyze: pick(p.analyze, DEFAULT_PROMPTS[k].analyze), learnFile: pick(p.learnFile, DEFAULT_PROMPTS[k].learnFile),
        learnMerge: pick(p.learnMerge, DEFAULT_PROMPTS[k].learnMerge), context: p.context ?? '', rules: p.rules ?? '',
      };
    }
    return out;
  }
  out.post = {
    analyze: keep(saved.analyzePrompt, out.post.analyze),
    learnFile: keep(saved.learnFilePrompt, out.post.learnFile),
    learnMerge: keep(saved.learnMergePrompt, out.post.learnMerge),
    // 종류 구분 전 컨텍스트·규칙은 그동안 JSP 프로젝트에 쓰던 것이라 후공정으로
    context: String(saved.context ?? ''), rules: String(saved.rules ?? ''),
  };
  return out;
}

function load(): HarnessConfig {
  const saved = storage.get<Saved | null>('cfg', null);
  if (!saved) return DEFAULTS;
  // 예전 코드 작성용 값(prompt·bePrompt·fePrompt·verify·feVerify·reference·screenMap·cwd)과 종류 구분 전 프롬프트 칸은 버린다
  const { prompt: _p, bePrompt: _b, fePrompt: _f, verify: _v, feVerify: _fv, reference: _r, screenMap: _s, cwd: _c, analyzePrompt: _ap, learnFilePrompt: _lf, learnMergePrompt: _lm, context: _ctx, rules: _rules, ...rest } =
    saved as Saved & Record<'prompt' | 'bePrompt' | 'fePrompt' | 'verify' | 'feVerify' | 'reference' | 'screenMap' | 'cwd', unknown>;
  const c = { ...DEFAULTS, ...rest };
  // 예전 기본값(JSP 전용)을 그대로 두었던 설정은 한 번만 새 기본값으로: 확장자 .jsp → 자동, 분석 폴더 apx3 → 전체
  if (!storage.get('jspDefaultsCleared', false)) {
    storage.set('jspDefaultsCleared', true);
    if (String(c.exts).trim() === '.jsp') c.exts = '';
    if (String(c.scanDirs).trim() === 'apx3') c.scanDirs = '';
  }
  return {
    ...c,
    kind: c.kind === 'pre' || c.kind === 'post' ? c.kind : '',
    stdin: !!c.stdin,
    preset: findPreset(c.preset) ? c.preset : 'custom',
    prompts: migratePrompts(saved),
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
  // 프롬프트만 기본값으로 — 종류별 컨텍스트·규칙은 그대로
  resetHarness: () => set(s => {
    const d = harnessDefaults();
    const keepText = (k: AsisKind) => ({ ...d.prompts[k], context: s.cfg.prompts[k].context, rules: s.cfg.prompts[k].rules });
    return { cfg: { ...s.cfg, ...d, prompts: { pre: keepText('pre'), post: keepText('post') } } };
  }),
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

/** 분석할 폴더(예: apx3)는 후공정에만 쓴다. 전공정은 레포 하나가 곧 분석 범위라 늘 전체 */
export const scanDirsOf = (c: Pick<HarnessConfig, 'kind' | 'scanDirs'>) => (c.kind === 'post' ? c.scanDirs : '');

/** 지금 프로젝트 종류 — 프로젝트를 열면 정해진다 */
export const kindOrThrow = (c: HarnessConfig): AsisKind => {
  if (!c.kind) throw new Error('프로젝트 종류(전공정·후공정)를 아직 모릅니다. 프로젝트를 다시 여세요');
  return c.kind;
};

/** 학습 라운드: 같은 하네스 명령, 프롬프트는 그 종류의 파일별·종합 두 개. 프로필은 지금처럼 {{context}}에 자동 포함 */
export const toLearnInput = (c: HarnessConfig, files: string[]): LearnInput => ({
  asis: c.asis, asisKind: kindOrThrow(c), tobe: c.tobe, command: c.command, stdin: c.stdin,
  filePrompt: c.prompts[kindOrThrow(c)].learnFile, mergePrompt: c.prompts[kindOrThrow(c)].learnMerge,
  rules: c.prompts[kindOrThrow(c)].rules, scanDirs: scanDirsOf(c), context: c.prompts[kindOrThrow(c)].context,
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
  asis: c.asis, asisKind: kindOrThrow(c), tobe: c.tobe, command: c.command, stdin: c.stdin,
  prompt: c.prompts[kindOrThrow(c)].analyze, rules: c.prompts[kindOrThrow(c)].rules, scanDirs: scanDirsOf(c), context: c.prompts[kindOrThrow(c)].context,
  ...runOptions(c),
});
