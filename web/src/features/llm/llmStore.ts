import { useEffect } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { ClaudeLlmInfo } from '@/api/types';
import { toastError } from '@/lib/notify';
import { useConfigStore, type HarnessConfig } from '../config/configStore';

/** 하네스 실행 위치 — Claude Code 가 프로젝트 settings 파일을 찾는 곳 */
export const harnessCwd = (c: Pick<HarnessConfig, 'cwd' | 'asis' | 'tobe'>) => (c.cwd === 'asis' ? c.asis : c.tobe);

/** Claude Code 가 쓰는 LLM (읽기 전용) — 콘솔은 고르지 않고 Claude Code 설정을 보여 주기만 한다 */
interface ClaudeLlmState {
  info: ClaudeLlmInfo | null;
  loading: boolean;
  load: () => Promise<void>;
}

export const useClaudeLlmStore = create<ClaudeLlmState>()(set => ({
  info: null,
  loading: false,
  load: async () => {
    set({ loading: true });
    try {
      set({ info: await harnessApi.claudeLlm(harnessCwd(useConfigStore.getState().cfg)) });
    } catch (e) {
      toastError(new Error('Claude Code 설정을 읽지 못했습니다: ' + (e as Error).message));
    }
    set({ loading: false });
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
