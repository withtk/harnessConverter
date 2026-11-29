import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { Popover } from '@mantine/core';
import { IconHelpCircle, IconMessageCircle } from '@/components/icons';
import { useAssistantStore } from '@/features/assistant/assistantStore';
import { HELP, type HelpKey } from '@/content/help';
import { HelpContent } from './HelpContent';
import classes from './form.module.css';

/** ? 아이콘 — 누르면 설명이 뜨고, 다시 누르거나 바깥을 누르거나 Esc 로 닫힌다. 아래 버튼으로 오른쪽 아래 질문 팝업에 이 항목을 붙여 연다 */
export function HelpTip({ help }: { help: HelpKey }) {
  const [opened, setOpened] = useState(false);
  const toggle = (e: MouseEvent | KeyboardEvent) => {
    // label 안에 있어도 클릭이 입력칸 포커스·체크 토글로 이어지지 않게
    e.preventDefault();
    e.stopPropagation();
    setOpened(o => !o);
  };
  return (
    <Popover opened={opened} onChange={setOpened} width={400} withArrow arrowSize={9} position="top" closeOnEscape>
      <Popover.Target>
        <span
          className={classes.help}
          data-open={opened || undefined}
          tabIndex={0}
          role="button"
          aria-label="도움말"
          aria-expanded={opened}
          onClick={toggle}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') toggle(e);
            else if (e.key === 'Escape' && opened) { e.stopPropagation(); setOpened(false); }
          }}
        >
          <IconHelpCircle size={15} stroke={1.6} />
        </span>
      </Popover.Target>
      <Popover.Dropdown className={classes.tooltip} onClick={e => e.stopPropagation()}>
        <HelpContent text={HELP[help]} />
        <button
          type="button"
          className={classes.helpAsk}
          onClick={() => { setOpened(false); useAssistantStore.getState().askAbout(help); }}
        >
          <IconMessageCircle size={14} stroke={1.8} />
          이 항목 더 물어보기
        </button>
      </Popover.Dropdown>
    </Popover>
  );
}

/** 라벨 텍스트 + (선택) 도움말 아이콘 */
export function HelpLabel({ label, help }: { label: ReactNode; help?: HelpKey }) {
  if (!help) return <>{label}</>;
  return (
    <span className={classes.labelRow}>
      {label}
      <HelpTip help={help} />
    </span>
  );
}
