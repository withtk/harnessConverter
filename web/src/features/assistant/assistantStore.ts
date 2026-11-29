import { create } from 'zustand';
import { harnessApi } from '@/api/endpoints';
import type { HelpMessage, HelpTopic } from '@/api/types';
import { HELP, HELP_TITLES, type HelpKey } from '@/content/help';

export interface ChatMessage extends HelpMessage {
  id: number;
  /** 답변 실패·중지 */
  error?: boolean;
  /** 이 질문을 보낼 때 붙어 있던 항목 */
  topicLabel?: string;
  ms?: number;
  model?: string | null;
}

interface AssistantState {
  opened: boolean;
  messages: ChatMessage[];
  /** 입력창 위 맥락 칩 — 질문과 함께 툴팁 원문이 서버로 간다 */
  topic: HelpTopic | null;
  /** 툴팁에서 열 때 입력창에 포커스를 주기 위한 값 */
  focusKey: number;
  pending: { startedAt: number; controller: AbortController } | null;
  open: () => void;
  close: () => void;
  toggle: () => void;
  /** 툴팁의 "이 항목 더 물어보기" */
  askAbout: (key: HelpKey) => void;
  clearTopic: () => void;
  ask: (question: string) => Promise<void>;
  stop: () => void;
  reset: () => void;
}

let seq = 0;
/** 서버로 보내는 이전 대화 (실패한 답은 빼고 최근 것만) */
const historyOf = (ms: ChatMessage[]): HelpMessage[] =>
  ms.filter(m => !m.error).slice(-10).map(({ role, text }) => ({ role, text }));

export const useAssistantStore = create<AssistantState>()((set, get) => ({
  opened: false,
  messages: [],
  topic: null,
  focusKey: 0,
  pending: null,
  open: () => set(s => ({ opened: true, focusKey: s.focusKey + 1 })),
  close: () => set({ opened: false }),
  toggle: () => (get().opened ? get().close() : get().open()),
  askAbout: key => set(s => ({
    opened: true,
    focusKey: s.focusKey + 1,
    topic: { key, label: HELP_TITLES[key], text: HELP[key] },
  })),
  clearTopic: () => set({ topic: null }),

  ask: async raw => {
    const question = raw.trim();
    const { pending, messages, topic } = get();
    if (!question || pending) return;
    const controller = new AbortController();
    const history = historyOf(messages);
    set({
      messages: [...messages, { id: ++seq, role: 'user', text: question, topicLabel: topic?.label }],
      pending: { startedAt: Date.now(), controller },
    });
    let reply: ChatMessage;
    try {
      const r = await harnessApi.askHelp({ question, history, ...(topic && { topic }) }, controller.signal);
      reply = { id: ++seq, role: 'assistant', text: r.answer || '(빈 답변)', error: !r.ok, ms: r.ms, model: r.model };
    } catch (e) {
      const aborted = controller.signal.aborted;
      reply = { id: ++seq, role: 'assistant', text: aborted ? '질문을 중지했습니다.' : (e as Error).message, error: true };
    }
    // 대화를 새로 시작했으면 늦게 온 답은 버린다
    if (get().pending?.controller !== controller) return;
    set(s => ({ messages: [...s.messages, reply], pending: null }));
  },
  stop: () => get().pending?.controller.abort(),
  reset: () => {
    get().pending?.controller.abort();
    set({ messages: [], topic: null, pending: null });
  },
}));
