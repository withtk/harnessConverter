import type { FileEntry } from '@/api/types';

/** 폴더 하나. 하위 폴더가 하나뿐이고 파일이 없으면 이름을 이어 붙여 한 줄로 줄인다 (WebContent/pm) */
export interface DirNode {
  /** 화면에 보이는 이름 (줄였으면 "a/b/c") */
  name: string;
  /** AS-IS 기준 전체 경로 — 펼침 상태의 키 */
  path: string;
  dirs: DirNode[];
  files: FileEntry[];
  /** 이 폴더 아래 모든 파일 경로 (폴더 체크용) */
  rels: string[];
}

export function buildTree(files: FileEntry[]): DirNode {
  const root: DirNode = { name: '', path: '', dirs: [], files: [], rels: [] };
  const index = new Map<string, DirNode>([['', root]]);
  const dirOf = (path: string): DirNode => {
    const hit = index.get(path);
    if (hit) return hit;
    const cut = path.lastIndexOf('/');
    const parent = dirOf(cut < 0 ? '' : path.slice(0, cut));
    const node: DirNode = { name: path.slice(cut + 1), path, dirs: [], files: [], rels: [] };
    parent.dirs.push(node);
    index.set(path, node);
    return node;
  };
  for (const f of files) {
    const cut = f.rel.lastIndexOf('/');
    dirOf(cut < 0 ? '' : f.rel.slice(0, cut)).files.push(f);
  }
  const finish = (n: DirNode): DirNode => {
    n.dirs = n.dirs.map(finish).sort((a, b) => a.name.localeCompare(b.name));
    n.files.sort((a, b) => a.rel.localeCompare(b.rel));
    n.rels = [...n.dirs.flatMap(d => d.rels), ...n.files.map(f => f.rel)];
    // 한 줄로 줄이기 (루트는 제외)
    if (n.path && n.files.length === 0 && n.dirs.length === 1) {
      const only = n.dirs[0];
      return { ...only, name: `${n.name}/${only.name}` };
    }
    return n;
  };
  return finish(root);
}

/** 모든 폴더 경로 (모두 접기용) */
export const allDirPaths = (n: DirNode): string[] => n.dirs.flatMap(d => [d.path, ...allDirPaths(d)]);

export const fileName = (rel: string) => rel.slice(rel.lastIndexOf('/') + 1);
