import { useEffect } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { ClaudeLlmInfo, ClaudeTestResult } from '@/api/types';
import { toastError } from '@/lib/notify';
import { useConfigStore, type HarnessConfig } from '../config/configStore';

/** 하네스 실행 위치 — Claude Code 가 프로젝트 settings 파일을 찾는 곳 */
export const harnessCwd = (c: Pick<HarnessConfig, 'cwd' | 'asis' | 'tobe'>) => (c.cwd === 'asis' ? c.asis : c.tobe);

/** Claude Code 가 쓰는 LLM (읽기 전용) — 콘솔은 고르지 않고 Claude Code 설정을 보여 주기만 한다 */
interface ClaudeLlmState {
  info: ClaudeLlmInfo | null;
  loading: boolean;
  load: () => Promise<void>;
  /** claude -p 실제 호출 확인: 연결(실행 위치·claude·LLM 설정)이 바뀔 때마다 한 번 */
  probe: LlmProbe;
  runProbe: () => Promise<ClaudeTestResult | { error: string }>;
}

export type LlmProbe =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ok' | 'fail'; result: ClaudeTestResult | { error: string }; at: number };

/** 이 값이 같으면 같은 연결로 보고 다시 호출하지 않는다 */
const probeKey = (i: ClaudeLlmInfo) => JSON.stringify([i.cwd, i.claude.used, i.provider, i.model, i.auth, i.items.map(x => [x.key, x.value])]);
let probedKey = '';
let probeSeq = 0;

export const useClaudeLlmStore = create<ClaudeLlmState>()((set, get) => ({
  info: null,
  loading: false,
  probe: { state: 'idle' },
  load: async () => {
    set({ loading: true });
    try {
      const info = await harnessApi.claudeLlm(harnessCwd(useConfigStore.getState().cfg));
      set({ info });
      const key = probeKey(info);
      if (key !== probedKey) {
        probedKey = key;
        if (info.cli.ok === false) set({ probe: { state: 'fail', result: { error: info.cli.text || 'claude 를 실행할 수 없습니다' }, at: Date.now() } });
        else void get().runProbe();
      }
    } catch (e) {
      toastError(new Error('Claude Code 설정을 읽지 못했습니다: ' + (e as Error).message));
    }
    set({ loading: false });
  },
  runProbe: async () => {
    const seq = ++probeSeq;
    set({ probe: { state: 'checking' } });
    let result: ClaudeTestResult | { error: string };
    try {
      result = await harnessApi.testClaude(harnessCwd(useConfigStore.getState().cfg));
    } catch (e) {
      result = { error: (e as Error).message };
    }
    // 그 사이 연결이 바뀌어 새 확인이 시작됐으면 옛 결과는 버린다
    if (seq === probeSeq) set({ probe: { state: 'error' in result || !result.ok ? 'fail' : 'ok', result, at: Date.now() } });
    return result;
  },
}));

/** 실행 위치가 바뀌면(입력이 멈춘 뒤) 다시 읽는다 */
export function useClaudeLlmSync(enabled: boolean) {
  const cwd = useConfigStore(s => harnessCwd(s.cfg));
  const [settled] = useDebouncedValue(cwd, 600);
  useEffect(() => {
    if (enabled) useClaudeLlmStore.getState().load();
  }, [enabled, settled]);
}

export const llmSummary = (info: ClaudeLlmInfo | null) => info?.summary ?? '확인 중…';
