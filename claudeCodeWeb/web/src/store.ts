import { create } from 'zustand';
import { api, connectEvents } from './api/client';
import type { HistoryEntry, Inspect, LlmState, RunEvent, ServerEvent, ServerInfo, Settings, Status } from './api/types';

export type View = 'chat' | 'catalog' | 'docs' | 'settings';

interface State {
  sseOk: boolean;
  loaded: boolean;
  settings: Settings | null;
  status: Status;
  inspect: Inspect | null;
  inspecting: boolean;
  history: HistoryEntry[];
  view: View;
  /** 지금 화면에 보이는 대화 = 명령(실행) id 들, 오래된 순 */
  thread: string[];
  events: Record<string, RunEvent[]>;
  docsVersion: number;
  llm: LlmState | null;
  server: ServerInfo | null;

  init: () => () => void;
  setView: (v: View) => void;
  openRun: (id: string) => Promise<void>;
  newChat: () => void;
  send: (prompt: string) => Promise<void>;
  stop: () => Promise<void>;
  saveSettings: (patch: Partial<Settings> & { apiKey?: string }) => Promise<void>;
  runInspect: () => Promise<void>;
  clearHistory: () => Promise<void>;
  checkLlm: () => Promise<void>;
}

export const useApp = create<State>((set, get) => ({
  sseOk: false,
  loaded: false,
  settings: null,
  status: { running: null, pending: [] },
  inspect: null,
  inspecting: false,
  history: [],
  view: 'chat',
  thread: [],
  events: {},
  docsVersion: 0,
  llm: null,
  server: null,

  init: () => {
    let wasDown = false;
    const load = () => api<{ settings: Settings; status: Status; inspect: Inspect | null; history: HistoryEntry[]; llm: LlmState; server: ServerInfo }>('GET', '/api/state')
      .then(s => {
        set({ settings: s.settings, status: s.status, inspect: s.inspect, history: s.history, llm: s.llm, server: s.server, loaded: true });
        if (s.status.running) get().openRun(s.status.running.id); // 실행 중이던 대화를 바로 보여 준다
      })
      .catch(() => set({ loaded: true }));
    load();
    // 서버가 꺼졌다 다시 켜지면 상태를 새로 받아 온다
    return connectEvents(onEvent, ok => {
      set({ sseOk: ok });
      if (!ok) wasDown = true;
      else if (wasDown) { wasDown = false; load(); }
    });

    function onEvent(e: ServerEvent) {
      switch (e.type) {
        case 'status': set({ status: e.data }); break;
        case 'settings': set({ settings: e.data }); break;
        case 'inspect': set({ inspect: e.data, inspecting: false }); break;
        case 'history': set(st => {
          const i = st.history.findIndex(h => h.id === e.data.id);
          if (i < 0) return { history: [e.data as HistoryEntry, ...st.history] };
          const history = st.history.slice(); history[i] = { ...history[i], ...e.data }; return { history };
        }); break;
        case 'history-cleared': set({ history: [], thread: [], events: {} }); break;
        case 'run-event': set(st => ({ events: { ...st.events, [e.runId]: [...(st.events[e.runId] ?? []), e.event] } })); break;
        case 'llm': set({ llm: e.data }); break;
        case 'docs-changed': set(st => ({ docsVersion: st.docsVersion + 1 })); break;
      }
    }
  },

  setView: view => set({ view }),

  openRun: async id => {
    const { history } = get();
    const h = history.find(x => x.id === id);
    // 같은 세션(이어서 한 명령들)을 하나의 대화로 묶어 보여 준다
    const ids = h?.sessionId ? history.filter(x => x.sessionId === h.sessionId).sort((a, b) => a.startedAt - b.startedAt).map(x => x.id) : [id];
    set({ thread: ids, view: 'chat' });
    const runningId = get().status.running?.id;
    const missing = ids.filter(x => !get().events[x] || x === runningId);
    const loaded = await Promise.all(missing.map(x => api<RunEvent[]>('GET', `/api/run?id=${encodeURIComponent(x)}`).then(ev => [x, ev] as const)));
    set(st => ({ events: { ...st.events, ...Object.fromEntries(loaded) } }));
  },

  newChat: () => set({ thread: [], view: 'chat' }),

  send: async prompt => {
    const { thread, history } = get();
    const last = history.find(h => h.id === thread[thread.length - 1]);
    const entry = await api<HistoryEntry>('POST', '/api/run', { prompt, resume: last?.sessionId || undefined });
    set(st => ({ thread: [...st.thread, entry.id], events: { ...st.events, [entry.id]: st.events[entry.id] ?? [] } }));
  },

  stop: async () => { await api('POST', '/api/stop'); },

  saveSettings: async patch => { const s = await api<Settings>('POST', '/api/settings', patch); set({ settings: s }); },

  runInspect: async () => {
    set({ inspecting: true });
    try { set({ inspect: await api<Inspect>('POST', '/api/inspect') }); } finally { set({ inspecting: false }); }
  },

  clearHistory: async () => { await api('DELETE', '/api/history'); },

  checkLlm: async () => { set({ llm: await api<LlmState>('POST', '/api/llm/check') }); },
}));

/** 현재 대화의 세션 id (이어서 보낼 대상) */
export function useThreadSession() {
  return useApp(s => {
    const lastId = s.thread[s.thread.length - 1];
    return s.history.find(h => h.id === lastId)?.sessionId ?? null;
  });
}
