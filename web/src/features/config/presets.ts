import type { Option } from '@/components';

export type PresetId = 'claude' | 'aider' | 'opencode' | 'dry' | 'dry-learn' | 'custom';

export interface Preset {
  id: PresetId;
  name: string;
  command: string;
  stdin: boolean;
  cwd: 'tobe' | 'asis';
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'claude', name: 'Claude Code (claude -p)', stdin: false, cwd: 'tobe',
    command: `claude -p {{prompt}} --append-system-prompt {{context}} --output-format stream-json --verbose --add-dir {{asis}} --permission-mode acceptEdits --allowedTools "Read,Glob,Grep,Edit,Write,Bash(./gradlew:*),Bash(npm:*)"`,
  },
  {
    id: 'aider', name: 'Aider', stdin: false, cwd: 'tobe',
    command: `aider --yes-always --no-auto-commits --no-show-model-warnings --read {{fileAbs}} --message {{prompt}}`,
  },
  { id: 'opencode', name: 'OpenCode (opencode run)', stdin: false, cwd: 'tobe', command: `opencode run {{prompt}}` },
  {
    id: 'dry', name: '테스트 (하네스 없이 흐름 확인)', stdin: true, cwd: 'tobe',
    command: `node {{harness}}/scripts/dry-run.mjs {{name}} {{file}}`,
  },
  {
    // LLM 없이 학습 흐름(노트·개정안·요약)과 코드 작성의 {{note}} 주입을 확인한다. 형식에 맞는 가짜 문서를 쓴다
    id: 'dry-learn', name: '테스트 (분석·이관 흐름, LLM 없음)', stdin: true, cwd: 'tobe',
    command: `node {{harness}}/scripts/dry-learn.mjs {{role}} {{asis}} {{file}} {{notePath}} {{proposedPath}} {{summaryPath}} {{profilePath}}`,
  },
  { id: 'custom', name: '직접 입력', stdin: false, cwd: 'tobe', command: '' },
];

export const PRESET_OPTIONS: Option<PresetId>[] = PRESETS.map(p => ({ value: p.id, label: p.name }));

export const CWD_OPTIONS: Option<'tobe' | 'asis'>[] = [
  { value: 'tobe', label: 'TO-BE' },
  { value: 'asis', label: 'AS-IS' },
];

export const findPreset = (id: string) => PRESETS.find(p => p.id === id);

export const PLACEHOLDERS = ['asis', 'tobe', 'file', 'fileAbs', 'name', 'rules', 'context', 'profile', 'note', 'reference', 'screen', 'phase', 'handoffPath'] as const;
/** 코드 작성 FE 단계 전용 */
export const FE_PLACEHOLDERS = ['handoff'] as const;
/** 학습 프롬프트 전용 (파일별: notePath / 종합: notes·proposedPath·summaryPath·profilePath) */
export const LEARN_PLACEHOLDERS = ['asis', 'tobe', 'file', 'rules', 'context', 'profile', 'notePath', 'notes', 'proposedPath', 'summaryPath', 'profilePath'] as const;
/** AS-IS 분석 프롬프트 전용 */
export const ANALYZE_PLACEHOLDERS = ['asis', 'tobe', 'fingerprint', 'profilePath', 'rules', 'context'] as const;
