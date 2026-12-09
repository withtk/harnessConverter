import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ActionIcon, Button, CloseButton, Loader, Paper, Text, Textarea, Tooltip, UnstyledButton } from '@mantine/core';
import { IconMessageCircle, IconRefresh, IconSend, IconX } from '@/components/icons';
import { Markdown } from '@/components';
import { useNow } from '@/lib/useNow';
import { useAssistantStore, type ChatMessage } from './assistantStore';
import { assistantPanelRef } from './panelRef';
import { usePanelSize, type Edge } from './usePanelSize';
import classes from './assistant.module.css';

const GENERAL_SUGGESTIONS = [
  '처음 쓰는데 어떤 순서로 하면 되나요?',
  '분석 노트 6번(API 설계안)은 어떻게 쓰나요?',
  'LLM은 어디서 바꾸나요?',
];
const TOPIC_SUGGESTIONS = [
  '예시로 어떻게 적으면 되나요?',
  '비워 두면 어떻게 되나요?',
  '이 값을 바꾸면 어디에 영향이 있나요?',
];

/** 오른쪽 아래: 사용법을 자연어로 묻는 팝업. 툴팁의 "이 항목 더 물어보기"와 이어진다 */
export function AssistantWidget() {
  const opened = useAssistantStore(s => s.opened);
  const toggle = useAssistantStore(s => s.toggle);
  return (
    <div className={classes.dock}>
      {opened && <AssistantPanel />}
      <Tooltip label={opened ? '사용법 질문 닫기' : '사용법 질문하기'} position="left">
        <ActionIcon size={48} radius="xl" variant="filled" className={classes.fab} onClick={toggle} aria-label="사용법 질문" aria-expanded={opened}>
          {opened ? <IconX size={22} /> : <IconMessageCircle size={24} />}
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

function AssistantPanel() {
  const { messages, topic, pending, focusKey, ask, stop, reset, close, clearTopic } = useAssistantStore();
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const now = useNow(!!pending);
  const { size, resizing, startResize, resetSize } = usePanelSize();

  useEffect(() => { inputRef.current?.focus(); }, [focusKey]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, !!pending]);

  const send = (text = draft) => {
    if (!text.trim() || pending) return;
    void ask(text);
    setDraft('');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 한글 조합 중 Enter 는 글자 확정이라 보내지 않는다
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  };
  const suggestions = topic ? TOPIC_SUGGESTIONS : messages.length ? [] : GENERAL_SUGGESTIONS;

  return (
    <Paper
      ref={assistantPanelRef}
      className={classes.panel}
      style={{ '--panel-w': `${size.w}px`, '--panel-h': `${size.h}px` } as CSSProperties}
      data-resizing={resizing || undefined}
      shadow="xl"
      withBorder
      role="dialog"
      aria-label="사용법 질문"
      // 설정 창 위에서 Esc 를 눌러도 설정 창이 아니라 이 팝업만 닫히게
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); close(); } }}
    >
      {(['top', 'left', 'corner'] as Edge[]).map(edge => (
        <div
          key={edge}
          className={classes.resize}
          data-edge={edge}
          onPointerDown={startResize(edge)}
          onDoubleClick={resetSize}
          title="끌어서 크기 조절 · 두 번 눌러 원래 크기"
          aria-hidden
        />
      ))}
      <div className={classes.header}>
        <Text fw={600} size="sm">사용법 질문</Text>
        <Text size="xs" c="dimmed" className={classes.headerHint}>README·docs 기준, Claude Code가 답합니다</Text>
        <Tooltip label="새 대화">
          <ActionIcon variant="subtle" color="gray" onClick={reset} aria-label="새 대화" disabled={!messages.length && !topic}>
            <IconRefresh size={16} />
          </ActionIcon>
        </Tooltip>
        <CloseButton size="sm" onClick={close} aria-label="닫기" />
      </div>

      <div className={classes.body}>
        {!messages.length && !pending && (
          <Text size="xs" c="dimmed" className={classes.empty}>
            콘솔 사용법을 자연어로 물어보세요. 입력 항목 옆 <b>?</b> 툴팁의 "이 항목 더 물어보기"를 누르면 그 항목을 맥락으로 붙여 묻습니다.
          </Text>
        )}
        {messages.map(m => <Bubble key={m.id} m={m} />)}
        {pending && (
          <div className={classes.waiting}>
            <Loader size={14} type="dots" />
            <Text size="xs" c="dimmed">답을 찾는 중… {Math.max(0, Math.round((now - pending.startedAt) / 1000))}초</Text>
            <Button size="compact-xs" variant="subtle" color="gray" onClick={stop}>중지</Button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className={classes.footer}>
        {topic && (
          <div className={classes.topic}>
            <span className={classes.topicLabel} title={topic.text}>📌 {topic.label}</span>
            <CloseButton size="xs" onClick={clearTopic} aria-label="항목 맥락 빼기" />
          </div>
        )}
        {suggestions.length > 0 && !pending && (
          <div className={classes.suggestions}>
            {suggestions.map(q => (
              <UnstyledButton key={q} className={classes.suggestion} onClick={() => send(q)}>{q}</UnstyledButton>
            ))}
          </div>
        )}
        <div className={classes.inputRow}>
          <Textarea
            ref={inputRef}
            className={classes.input}
            value={draft}
            onChange={e => setDraft(e.currentTarget.value)}
            onKeyDown={onKeyDown}
            placeholder={topic ? `"${topic.label}"에 대해 물어보세요` : '예: 조각 JSP는 왜 처음부터 선택되지 않나요?'}
            autosize
            minRows={1}
            maxRows={5}
            aria-label="질문"
          />
          <ActionIcon size={36} onClick={() => send()} disabled={!draft.trim() || !!pending} aria-label="보내기">
            <IconSend size={18} />
          </ActionIcon>
        </div>
        <Text size="10px" c="dimmed">Enter 보내기 · Shift+Enter 줄바꿈</Text>
      </div>
    </Paper>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  if (m.role === 'user') {
    return (
      <div className={classes.userRow}>
        {m.topicLabel && <span className={classes.userTopic}>📌 {m.topicLabel}</span>}
        <div className={classes.user}>{m.text}</div>
      </div>
    );
  }
  return (
    <div className={classes.assistant} data-error={m.error || undefined}>
      {m.error ? <Text size="sm" c="red">{m.text}</Text> : <Markdown>{m.text}</Markdown>}
      {m.ms != null && (
        <Text size="10px" c="dimmed" mt={4}>{(m.ms / 1000).toFixed(1)}초{m.model ? ` · ${m.model}` : ''}</Text>
      )}
    </div>
  );
}
