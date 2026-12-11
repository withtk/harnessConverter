// 생성 문서(.md) — 현재 프로젝트의 문서 폴더(설정 mdDir)에 쌓고 목록·내용을 보여 준다
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSettings } from './store.mjs';

export const docsRoot = () => path.join(getSettings().projectDir, getSettings().mdDir);

const SKIP = new Set(['node_modules', '.git']);

export async function listDocs() {
  const root = docsRoot();
  const out = [];
  async function walk(dir, depth) {
    if (depth > 4) return;
    for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) await walk(full, depth + 1); continue; }
      if (!/\.(md|markdown)$/i.test(e.name)) continue;
      const st = await fs.stat(full).catch(() => null); if (!st) continue;
      const head = await readHead(full);
      out.push({ path: path.relative(root, full), size: st.size, mtime: st.mtimeMs, title: head.match(/^#\s+(.+)$/m)?.[1]?.trim() || e.name });
    }
  }
  await walk(root, 0);
  out.sort((a, b) => b.mtime - a.mtime);
  return { root, files: out };
}

async function readHead(file) {
  const fh = await fs.open(file, 'r').catch(() => null); if (!fh) return '';
  try { const buf = Buffer.alloc(2048); const { bytesRead } = await fh.read(buf, 0, 2048, 0); return buf.subarray(0, bytesRead).toString('utf8'); }
  finally { await fh.close(); }
}

/** 문서 폴더 밖은 읽지 않는다 */
export async function readDoc(rel) {
  const root = path.resolve(docsRoot());
  const full = path.resolve(root, String(rel || ''));
  if (full !== root && !full.startsWith(root + path.sep)) throw new Error('문서 폴더 밖의 파일입니다');
  if (!/\.(md|markdown)$/i.test(full)) throw new Error('md 파일만 볼 수 있습니다');
  return fs.readFile(full, 'utf8');
}

const pad = n => String(n).padStart(2, '0');
export function stamp(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
const slug = s => String(s).replace(/[\s/\\:*?"<>|#]+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'result';

/** 명령 결과를 md 로 저장하고, 문서 폴더 기준 상대 경로를 돌려준다 */
export async function saveResultDoc({ prompt, result, sessionId, costUsd, startedAt }) {
  const root = docsRoot();
  await fs.mkdir(root, { recursive: true });
  const name = `${stamp(new Date(startedAt))}-${slug(prompt.split('\n')[0])}.md`;
  const body = [
    `# ${prompt.split('\n')[0].slice(0, 80)}`,
    '',
    `- 실행: ${new Date(startedAt).toLocaleString('ko-KR')}`,
    sessionId ? `- 세션: \`${sessionId}\`` : null,
    costUsd != null ? `- 비용: $${costUsd.toFixed(4)}` : null,
    '',
    '## 명령',
    '',
    '```text', prompt, '```',
    '',
    '## 결과',
    '',
    result || '(결과 없음)',
    '',
  ].filter(l => l !== null).join('\n');
  await fs.writeFile(path.join(root, name), body);
  return name;
}
