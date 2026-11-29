import { memo, type ReactNode } from 'react';
import { Checkbox } from '@mantine/core';
import { ListRow } from '@/components';
import { IconChevronDown, IconChevronRight, IconFolder } from '@/components/icons';
import type { FileEntry } from '@/api/types';
import { fileName, type DirNode } from './buildFileTree';

interface Props {
  node: DirNode;
  depth?: number;
  checked: Set<string>;
  collapsed: Set<string>;
  onToggleDir: (path: string) => void;
  onCheck: (rels: string[], on: boolean) => void;
  renderFile: (file: FileEntry, label: string, depth: number) => ReactNode;
}

const FolderRow = memo(function FolderRow({ node, depth, open, on, some, onToggleDir, onCheck }: {
  node: DirNode; depth: number; open: boolean; on: number; some: boolean;
  onToggleDir: (path: string) => void; onCheck: (rels: string[], on: boolean) => void;
}) {
  const all = on === node.rels.length;
  return (
    <ListRow
      variant="folder"
      depth={depth}
      onClick={() => onToggleDir(node.path)}
      title={node.path}
      leading={
        <>
          {open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
          <Checkbox
            size="xs"
            ml={6}
            aria-label={`${node.path} 폴더 전체 선택`}
            checked={all}
            indeterminate={some && !all}
            onClick={e => e.stopPropagation()}
            onChange={e => onCheck(node.rels, e.currentTarget.checked)}
          />
          <IconFolder size={14} style={{ marginLeft: 8 }} />
        </>
      }
      meta={`${on ? `${on} / ` : ''}${node.rels.length}개`}
    >
      {node.name}/
    </ListRow>
  );
});

/** 대상 파일을 폴더별로 — 폴더 행: 펼치기·접기, 체크하면 아래 파일 전부 */
export function FileTree({ node, depth = 0, checked, collapsed, onToggleDir, onCheck, renderFile }: Props) {
  return (
    <>
      {node.dirs.map(d => {
        const open = !collapsed.has(d.path);
        const on = d.rels.reduce((n, r) => n + (checked.has(r) ? 1 : 0), 0);
        return (
          <div key={d.path} role="group" aria-label={d.path}>
            <FolderRow node={d} depth={depth} open={open} on={on} some={on > 0} onToggleDir={onToggleDir} onCheck={onCheck} />
            {open && (
              <FileTree node={d} depth={depth + 1} checked={checked} collapsed={collapsed} onToggleDir={onToggleDir} onCheck={onCheck} renderFile={renderFile} />
            )}
          </div>
        );
      })}
      {node.files.map(f => renderFile(f, fileName(f.rel), depth))}
    </>
  );
}
