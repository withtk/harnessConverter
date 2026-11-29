import type { ReactNode } from 'react';
import { Accordion, Text } from '@mantine/core';
import { HelpTip } from '@/components';
import type { HelpKey } from '@/content/help';
import classes from './sidebar.module.css';

/** 사이드바 번호 섹션 하나 = 아코디언 항목. 머리: 번호 원 + 제목 + (접혔을 때 볼) 요약 + 도움말 */
export function SidebarSection({ value, no, title, help, summary, children }: {
  value: string;
  no: number;
  title: string;
  help?: HelpKey;
  summary?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Accordion.Item value={value} className={classes.item}>
      <div className={classes.head}>
        <Accordion.Control className={classes.control} aria-label={`${no}. ${title}`}>
          <span className={classes.title}>
            <span className={classes.no}>{no}</span>
            <span className={classes.label}>{title}</span>
            {summary && <Text component="span" size="xs" c="dimmed" truncate="end" className={classes.summary}>{summary}</Text>}
          </span>
        </Accordion.Control>
        {/* 도움말은 버튼(Control) 밖에 둬서 눌러도 접히지 않게 */}
        {help && <span className={classes.help}><HelpTip help={help} /></span>}
      </div>
      <Accordion.Panel>{children}</Accordion.Panel>
    </Accordion.Item>
  );
}
