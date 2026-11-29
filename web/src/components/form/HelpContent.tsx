import { Fragment, type ReactNode } from 'react';
import classes from './form.module.css';

/** 치환자 {{x}}·명령 옵션 --flag 는 코드 글꼴로 */
const TOKEN = /(\{\{\w+\}\}|(?<![\w-])--[a-z][\w-]*)/g;

function Inline({ text }: { text: string }) {
  const parts = text.split(TOKEN);
  return <>{parts.map((p, i) => (i % 2 ? <code key={i} className={classes.helpCode}>{p}</code> : <Fragment key={i}>{p}</Fragment>))}</>;
}

/** "라벨: 내용" 의 라벨 — 짧은 앞부분만 라벨로 본다 (문장 중간의 콜론은 무시) */
function splitLabel(line: string): [string, string] | null {
  const m = /^([^:]{1,24}?):\s+(.+)$/.exec(line);
  if (!m || /[.。]$|\.\s/.test(m[1])) return null;
  return [m[1], m[2]];
}

const COMMAND = /^(cd |npx |npm |claude |\.\/|gradlew)/;

function Item({ line }: { line: string }) {
  // "{{a}}: … / {{b}}: …" 처럼 한 줄에 여러 항목이 있으면 나눠 보여 준다
  const segments = line.includes(' / ') && line.split(' / ').every(s => splitLabel(s)) ? line.split(' / ') : [line];
  return (
    <li className={classes.helpItem}>
      {segments.map((seg, i) => {
        const lab = splitLabel(seg);
        let body: ReactNode = <Inline text={seg} />;
        if (lab) {
          const [label, rest] = lab;
          body = (
            <>
              <span className={label === '예' ? classes.helpExample : classes.helpLabel}>{label === '예' ? '예' : <Inline text={label} />}</span>
              {label !== '예' && ' '}
              {label === '예' && COMMAND.test(rest) ? <code className={classes.helpCmd}>{rest}</code> : <Inline text={rest} />}
            </>
          );
        }
        return <div key={i} className={i ? classes.helpSub : undefined}>{body}</div>;
      })}
    </li>
  );
}

/** 도움말 글 — 첫 줄(요지)은 굵게, "· " 줄은 들여 쓴 목록으로, "라벨:" 은 굵게 */
export function HelpContent({ text }: { text: string }) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length) blocks.push(<ul key={blocks.length} className={classes.helpList}>{items.map((l, i) => <Item key={i} line={l} />)}</ul>);
    items = [];
  };
  lines.forEach((l, i) => {
    if (l.startsWith('·')) return items.push(l.replace(/^·\s*/, ''));
    flush();
    blocks.push(<p key={blocks.length} className={i === 0 ? classes.helpLead : classes.helpPara}><Inline text={l} /></p>);
  });
  flush();
  return <div className={classes.helpBody}>{blocks}</div>;
}
