import type { Option } from '@/components';

export type PresetId = 'claude' | 'aider' | 'opencode' | 'dry-learn' | 'custom';

export interface Preset {
  id: PresetId;
  name: string;
  command: string;
  stdin: boolean;
}

export const PRESETS: readonly Preset[] = [
  {
    // 분석은 읽기 + 결과 파일 쓰기만. TO-BE를 같이 읽게 하려면 명령 끝에 --add-dir <TO-BE 경로> 를 더한다
    id: 'claude', name: 'Claude Code (claude -p)', stdin: false,
    command: `claude -p {{prompt}} --append-system-prompt {{context}} --output-format stream-json --verbose --add-dir {{asis}} --permission-mode acceptEdits --allowedTools "Read,Glob,Grep,Write"`,
  },
  {
    id: 'aider', name: 'Aider', stdin: false,
    command: `aider --yes-always --no-auto-commits --no-show-model-warnings --read {{fileAbs}} --message {{prompt}}`,
  },
  { id: 'opencode', name: 'OpenCode (opencode run)', stdin: false, command: `opencode run {{prompt}}` },
  {
    // LLM 없이 분석 흐름(프로필·노트·개정안·요약)을 확인한다. 형식에 맞는 가짜 문서를 쓴다
    id: 'dry-learn', name: '테스트 (분석 흐름, LLM 없음)', stdin: true,
    command: `node {{harness}}/scripts/dry-learn.mjs {{role}} {{asis}} {{file}} {{notePath}} {{proposedPath}} {{summaryPath}} {{profilePath}}`,
  },
  { id: 'custom', name: '직접 입력', stdin: false, command: '' },
];

export const PRESET_OPTIONS: Option<PresetId>[] = PRESETS.map(p => ({ value: p.id, label: p.name }));

export const findPreset = (id: string) => PRESETS.find(p => p.id === id);

/** 하네스 명령에 쓸 수 있는 치환자 */
export const PLACEHOLDERS = ['prompt', 'asis', 'tobe', 'file', 'fileAbs', 'name', 'rules', 'context', 'profile', 'role', 'harness', 'notePath', 'proposedPath', 'summaryPath', 'profilePath'] as const;
/** 학습 프롬프트 전용 (파일별: notePath / 종합: notes·proposedPath·summaryPath·profilePath) */
export const LEARN_PLACEHOLDERS = ['asis', 'tobe', 'file', 'rules', 'context', 'profile', 'notePath', 'notes', 'proposedPath', 'summaryPath', 'profilePath'] as const;
/** AS-IS 분석 프롬프트 전용 */
export const ANALYZE_PLACEHOLDERS = ['asis', 'tobe', 'fingerprint', 'profilePath', 'rules', 'context'] as const;
