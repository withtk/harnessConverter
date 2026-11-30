import type { LogEntry } from '@/api/types';
import { formatSpan, truncate } from '@/lib/format';

export type LogKind = '' | 'sys' | 'err' | 'tool' | 'res' | 'dim';
export interface LogLine {
  kind: LogKind;
  text: string;
}

interface ContentBlock {
  type: string;
  text?: string;
  thinking?: string;
  name?: string;
  input?: Record<string, unknown>;
  content?: string | { text?: string }[];
  is_error?: boolean;
}

/** 하네스 출력 해석: Claude Code stream-json 은 사람이 읽기 좋게, 나머지는 원문 그대로 */
export function formatLog(m: LogEntry, raw: boolean): LogLine[] {
  if (m.s !== 'out' || raw || m.l[0] !== '{') return [{ kind: m.s === 'out' ? '' : m.s, text: m.l }];
  let j: any;
  try {
    j = JSON.parse(m.l);
  } catch {
    return [{ kind: '', text: m.l }];
  }
  const blocks: ContentBlock[] = j.message?.content || [];

  if (j.type === 'system' && j.subtype === 'init') return [{ kind: 'sys', text: `세션 시작 · 모델 ${j.model || '?'}` }];

  if (j.type === 'assistant') {
    return blocks.flatMap((c): LogLine[] => {
      if (c.type === 'text') return [{ kind: '', text: c.text ?? '' }];
      if (c.type === 'tool_use') {
        const i = c.input ?? {};
        const target = i.file_path ?? i.command ?? i.pattern ?? i.path ?? JSON.stringify(i);
        return [{ kind: 'tool', text: `▸ ${c.name}  ${truncate(target, 160)}` }];
      }
      if (c.type === 'thinking') return [{ kind: 'dim', text: truncate(c.thinking, 300) }];
      return [];
    });
  }

  if (j.type === 'user') {
    return blocks
      .filter(c => c.type === 'tool_result')
      .map(c => {
        const text = Array.isArray(c.content) ? c.content.map(x => x.text || '').join(' ') : c.content;
        return { kind: c.is_error ? 'err' : 'dim', text: (c.is_error ? '  ✗ ' : '  ↳ ') + truncate(text, 200) };
      });
  }

  if (j.type === 'result') {
    const head = `■ ${j.subtype === 'success' ? '완료' : j.subtype} · ${j.num_turns ?? '?'}턴 · ${formatSpan(j.duration_ms || 0)}${j.total_cost_usd != null ? ' · $' + j.total_cost_usd.toFixed(3) : ''}`;
    return [{ kind: 'res', text: head }, ...(j.result ? [{ kind: '' as const, text: j.result }] : [])];
  }

  return [{ kind: 'dim', text: truncate(m.l, 200) }];
}
