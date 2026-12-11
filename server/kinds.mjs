// AS-IS 프로젝트 종류는 둘뿐이고 서로 섞이지 않는다.
//  - 전공정(pre): Vert.x. 레포가 여러 개이며 레포 하나 = 프로젝트 하나. 분석 단위 = .java 파일(라우트·EventBus 등록문이 있는 것이 진입점)
//  - 후공정(post): JSP. 레포 하나. 분석 단위 = .jsp 화면(include 조각은 화면과 함께 읽음)
// 프로필·분석 결과 폴더, 스캔 확장자, 규칙 폴더, 노트 섹션이 종류마다 따로다.
import fs from 'node:fs/promises';
import path from 'node:path';

export const KINDS = {
  pre: {
    id: 'pre', label: '전공정', tech: 'Vert.x', dir: '전공정', exts: ['.java'], notesDir: 'notes', unit: '소스',
    noteSections: ['요약', '진입점', '요청·응답 계약', '호출 사슬', '비동기·스레드', '데이터·트랜잭션', 'TO-BE 설계안', '프로필과 다른 점·새로 알게 된 것', '미확인'],
  },
  post: {
    id: 'post', label: '후공정', tech: 'JSP', dir: '후공정', exts: ['.jsp'], notesDir: 'screens', unit: '화면',
    noteSections: ['요약', 'include 구성', '서버 호출 목록', '호출 사슬', '데이터', 'TO-BE 설계안', '프로필과 다른 점·새로 알게 된 것', '미확인'],
  },
};
export const KIND_IDS = Object.keys(KINDS);
export const isKind = k => Object.hasOwn(KINDS, String(k));
export const kindLabel = k => (isKind(k) ? `${KINDS[k].label}(${KINDS[k].tech})` : '종류 미지정');

/* ---------- Vert.x 진입점: 라우트·매핑 어노테이션·EventBus 수신 등록문 ---------- */
const ROUTE_RE = /\.(get|post|put|delete|patch|head|options|route|routeWithRegex)\s*\(\s*(?:HttpMethod\.\w+\s*,\s*)?"(\/[^"]*)"/g;
const MAPPING_RE = /@(Get|Post|Put|Delete|Patch|Request)Mapping\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?\{?\s*"([^"]+)"/g;
const CONSUMER_RE = /\.(consumer|localConsumer)\s*\(\s*"([^"]+)"/g;
/** .java 본문 안의 진입점 등록문 수 (라우트 + 매핑 + EventBus 수신) */
export function countEntries(text) {
  const s = String(text || '');
  let n = 0;
  for (const re of [ROUTE_RE, MAPPING_RE, CONSUMER_RE]) n += [...s.matchAll(re)].length;
  return n;
}

/* ---------- 종류 판별 (프로젝트를 열 때, LLM 없음 · 사람이 고르지 않는다) ----------
   종류는 둘뿐이므로 늘 둘 중 하나로 정한다.
   1) .jsp 가 있으면 후공정. 단 io.vertx 를 import 하는 .java 가 .jsp 보다 많으면 전공정
   2) .jsp 가 없으면 전공정: Vert.x import, 빌드 파일(pom.xml·build.gradle)의 io.vertx 의존성, 그도 없으면 .java 가 있는 것만으로
   3) .jsp 도 .java 도 없으면 AS-IS 경로가 틀린 것 → 모름(null) */
const SKIP = new Set(['node_modules', '.git', '.svn', 'target', 'build', 'dist', 'out', 'bin', '.idea', '.gradle', '.vscode']);
export async function detectKind(root, { maxFiles = 20000, maxJavaRead = 600 } = {}) {
  let jsp = 0, java = 0, vertx = 0, seen = 0, javaRead = 0, buildVertx = false;
  const BUILD = new Set(['pom.xml', 'build.gradle', 'build.gradle.kts']);
  async function go(dir) {
    let ents; try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (seen >= maxFiles) return;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.startsWith('.')) await go(p); continue; }
      if (!e.isFile()) continue;
      seen++;
      const ext = path.extname(e.name).toLowerCase();
      if (BUILD.has(e.name) && !buildVertx) buildVertx = /io\.vertx/.test(await fs.readFile(p, 'utf8').catch(() => ''));
      if (ext === '.jsp') jsp++;
      else if (ext === '.java') {
        java++;
        if (javaRead < maxJavaRead) {
          javaRead++;
          const h = await fs.open(p, 'r').catch(() => null);
          if (h) {
            try { const buf = Buffer.alloc(16 * 1024); const { bytesRead } = await h.read(buf, 0, buf.length, 0); if (/\bimport\s+io\.vertx\./.test(buf.subarray(0, bytesRead).toString('utf8'))) vertx++; }
            finally { await h.close(); }
          }
        }
      }
    }
  }
  await go(path.resolve(root));
  const evidence = [`JSP ${jsp}개`, `Java ${java}개${javaRead < java ? ` (앞 ${javaRead}개 확인)` : ''}`, `Vert.x import ${vertx}개`];
  if (buildVertx) evidence.push('빌드 파일에 io.vertx 의존성');
  const kind = jsp ? (vertx > jsp ? 'pre' : 'post') : (vertx || buildVertx || java) ? 'pre' : null;
  return { kind, evidence: evidence.join(' · '), counts: { jsp, java, vertx, buildVertx } };
}
