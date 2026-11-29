import { memo, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import classes from './markdown.module.css';

interface Props {
  children: string;
  /** 인라인 코드가 이 목록에 있으면(백틱 파일 경로 중 AS-IS에 있는 것) 링크처럼 그리고 누르면 onOpenPath */
  links?: readonly string[];
  onOpenPath?: (path: string) => void;
}

/** 경로 비교용: 끝의 :줄번호·구두점 제거 (서버 citedPaths 와 같은 규칙) */
const normPath = (s: string) => s.replace(/:\d+(-\d+)?$/, '').replace(/[),.;]+$/, '');

/** md 렌더링: 표·코드 블록·체크박스(GFM). 문서 팝업의 "보기" 탭 */
export const Markdown = memo(function Markdown({ children, links, onOpenPath }: Props) {
  const set = new Set(links ?? []);
  const components: Components = {
    code({ className, children: c, node: _node, ...rest }) {
      const text = String(c ?? '');
      const block = /language-/.test(className ?? '') || text.includes('\n');
      if (!block && onOpenPath && set.has(normPath(text))) {
        return (
          <button type="button" className={classes.pathLink} title="이 파일 원문 보기" onClick={() => onOpenPath(normPath(text).replace(/^\/+/, ''))}>
            {text}
          </button>
        );
      }
      return <code className={className} {...rest}>{c as ReactNode}</code>;
    },
    a({ children: c, href }) {
      return <a href={href} target="_blank" rel="noreferrer">{c}</a>;
    },
  };
  return (
    <div className={classes.md}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{children}</ReactMarkdown>
    </div>
  );
});
