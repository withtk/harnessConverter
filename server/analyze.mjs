// AS-IS 분석 — 프레임워크 지문 추출(코드) + 프로필 검증(코드). LLM은 그 사이에서 프로필을 쓴다.
// 프레임워크를 미리 가정하지 않는다: 어떤 레거시든 import·상속·시그니처·XML·라이브러리에서 단서를 모은다.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import fss from 'node:fs';
import { fileURLToPath } from 'node:url';
import { KINDS, KIND_IDS, detectKind, isKind } from './kinds.mjs';

export const SKIP_DIRS = new Set(['node_modules', '.git', '.svn', 'target', 'build', 'dist', 'out', 'bin', '.idea', '.gradle', '.vscode']);
const TEXT_EXT = new Set(['.java', '.jsp', '.jspf', '.inc', '.tag', '.tld', '.xml', '.js', '.properties', '.html', '.htm', '.sql', '.gradle', '.xfdl', '.xjs', '.json', '.yml', '.yaml']);
const MAX_FILES = 40000, MAX_READ = 256 * 1024;

/* ---------- 프로필·분석 결과 위치 (콘솔 아래 .profiles/<종류>/<AS-IS 최상위 폴더 이름>/) ----------
   종류(전공정·후공정)가 첫 분류, AS-IS 프로젝트 폴더 이름이 둘째 분류다:
   /work/order-api (전공정) → .profiles/전공정/order-api/order-api-profile.md
   /work/legacy-shop (후공정) → .profiles/후공정/legacy-shop/legacy-shop-profile.md
   두 종류는 섞이지 않는다: 폴더·목록·프롬프트·규칙·노트 형식이 따로다.
   경로가 바뀌어도(다른 PC·임시 폴더) 종류와 이름이 같으면 같은 결과를 그대로 불러온다.
   프로필을 새로 쓰거나 승인으로 바꿀 때마다 이전 것은 profile-history/ 에 시각을 붙여 쌓는다.
   AS-IS는 읽기 전용이라 그 안에 쓰지 않는다. */
export const PROFILES_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.profiles'); // 프로젝트 루트/.profiles
const safeName = s => (s || 'root').replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^\.+/, '_').slice(0, 80);
export const profileName = asis => safeName(path.basename(path.resolve(asis)));
const KIND_DIRS = new Set(KIND_IDS.map(k => KINDS[k].dir));
const filesIn = (dir, name) => ({
  dir, name,
  profile: path.join(dir, `${name}-profile.md`),
  history: path.join(dir, 'profile-history'),
  meta: path.join(dir, 'profile.json'),
  fpMd: path.join(dir, `${name}-fingerprint.md`),
  fpJson: path.join(dir, 'fingerprint.json'),
});

/* ---------- AS-IS → 종류·폴더 (.profiles/index.json) ----------
   프로젝트를 열 때(스캔) 고른 종류를 경로마다 적어 둔다. 그 뒤의 모든 요청은 이 기록으로 폴더를 찾는다 */
const INDEX = path.join(PROFILES_ROOT, 'index.json');
const readIndexSync = () => { try { return JSON.parse(fss.readFileSync(INDEX, 'utf8')) || {}; } catch { return {}; } };
let index = readIndexSync();
let indexWrites = Promise.resolve();
const saveIndex = () => {
  const snap = JSON.stringify(index, null, 2);
  const run = indexWrites.then(async () => { await fs.mkdir(PROFILES_ROOT, { recursive: true }); await fs.writeFile(INDEX, snap); });
  indexWrites = run.catch(() => {});
  return run.catch(() => {});
};
const kindDirOf = (kind, name) => path.join(PROFILES_ROOT, KINDS[kind].dir, name);

/** 이 AS-IS의 종류: 연 기록 → 없으면 같은 이름 폴더가 한 종류에만 있을 때 그 종류. 모르면 null */
export function kindOf(asis) {
  const abs = path.resolve(asis);
  const k = index[abs]?.kind;
  if (isKind(k)) return k;
  const name = profileName(abs);
  const has = KIND_IDS.filter(id => fss.existsSync(kindDirOf(id, name)));
  return has.length === 1 ? has[0] : null;
}

export const profilePaths = (asis, kind = kindOf(asis)) => {
  if (!isKind(kind)) throw new Error('이 AS-IS가 전공정인지 후공정인지 모릅니다. 프로젝트를 다시 열면 하네스가 판별합니다');
  const name = profileName(asis);
  return { ...filesIn(kindDirOf(kind, name), name), kind, rel: `.profiles/${KINDS[kind].dir}/${name}/${name}-profile.md` };
};
const stamp = (t = new Date()) => {
  const p = n => String(n).padStart(2, '0');
  return `${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}`;
};
/** 지금 프로필을 쌓아 둘 이력 파일 경로: profile-history/<이름>-profile-<시각>-<왜>.md */
export async function historyPathFor(P, why) {
  await fs.mkdir(P.history, { recursive: true });
  let f = path.join(P.history, `${P.name}-profile-${stamp()}-${why}.md`);
  for (let i = 2; await fs.stat(f).then(() => true, () => false); i++) f = path.join(P.history, `${P.name}-profile-${stamp()}-${why}-${i}.md`);
  return f;
}

/**
 * AS-IS 경로를 종류와 함께 기록한다. kind 를 안 주면 기록된 종류를 그대로 쓴다.
 * 같은 AS-IS의 종류를 바꾸면 쌓인 결과 폴더도 새 종류 아래로 옮긴다(새 종류에 같은 이름 폴더가 없을 때만)
 */
export async function registerAsis(asis, kind) {
  const abs = path.resolve(asis), name = profileName(abs);
  const prev = kindOf(abs);
  const k = isKind(kind) ? kind : prev;
  if (!isKind(k)) throw new Error('프로젝트 종류(전공정·후공정)를 정하지 못했습니다');
  if (prev && prev !== k) {
    const from = kindDirOf(prev, name), to = kindDirOf(k, name);
    if (fss.existsSync(from) && !fss.existsSync(to)) {
      await fs.mkdir(path.dirname(to), { recursive: true });
      await fs.rename(from, to);
      for (const v of Object.values(index)) if (v.dir === name && v.kind === prev) v.kind = k;
    }
  }
  if (index[abs]?.dir === name && index[abs]?.kind === k) return k;
  index[abs] = { dir: name, kind: k, at: Date.now() };
  await saveIndex();
  return k;
}

/* ---------- 최근에 연 경로 (.profiles/recent.json) ----------
   프로젝트 팝업의 "최근" 칩. 브라우저가 아니라 콘솔에 두어, 어느 브라우저·주소로 열어도 같은 목록이 보인다.
   파일이 아직 없으면 AS-IS 쪽은 index.json 에 기록된(예전에 연) 경로로 채운다 */
const RECENT = path.join(PROFILES_ROOT, 'recent.json');
const RECENT_MAX = 8;
const RECENT_KINDS = ['asis', 'tobe'];
const samePath = (a, b) => path.resolve(a) === path.resolve(b);
function readRecentSync() {
  try {
    const r = JSON.parse(fss.readFileSync(RECENT, 'utf8')) || {};
    return Object.fromEntries(RECENT_KINDS.map(k => [k, (Array.isArray(r[k]) ? r[k] : []).filter(p => typeof p === 'string' && p.trim())]));
  } catch {
    const asis = Object.entries(index).sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0)).map(([p]) => p).slice(0, RECENT_MAX);
    return { asis, tobe: [] };
  }
}
let recent = null;
let recentWrites = Promise.resolve();
const saveRecent = () => {
  const snap = JSON.stringify(recent, null, 2);
  const run = recentWrites.then(async () => { await fs.mkdir(PROFILES_ROOT, { recursive: true }); await fs.writeFile(RECENT, snap); });
  recentWrites = run.catch(() => {});
  return run.catch(() => {});
};
/** 최근 경로: 지금 없는 폴더는 빼고 보여 준다(목록에서 지우지는 않음 — 드라이브가 잠깐 빠졌을 수 있다) */
export function readRecent() {
  recent ??= readRecentSync();
  return Object.fromEntries(RECENT_KINDS.map(k => [k, recent[k].filter(p => fss.existsSync(p))]));
}
/** 앞에 넣고 같은 경로는 하나만. 여러 개면 뒤의 것이 맨 앞에 온다 */
export async function rememberRecent(kind, paths) {
  if (!RECENT_KINDS.includes(kind)) throw new Error(`최근 경로 종류가 틀렸습니다: ${kind}`);
  recent ??= readRecentSync();
  let list = recent[kind];
  for (const p of paths.map(p => String(p || '').trim()).filter(Boolean)) list = [p, ...list.filter(x => !samePath(x, p))];
  recent[kind] = list.slice(0, RECENT_MAX);
  await saveRecent();
  return readRecent();
}
export async function forgetRecent(kind, p) {
  if (!RECENT_KINDS.includes(kind)) throw new Error(`최근 경로 종류가 틀렸습니다: ${kind}`);
  recent ??= readRecentSync();
  recent[kind] = recent[kind].filter(x => !samePath(x, String(p || '')));
  await saveRecent();
  return readRecent();
}

/** 예전 저장 구조를 .profiles/<종류>/<이름>/ 으로 한 번 옮긴다.
    1) .profiles/<이름>-<해시10>/asis-profile.md … → .profiles/<이름>/ (파일 이름도 새 규칙으로)
    2) .profiles/<이름>/ (종류 없음) → .profiles/<종류>/<이름>/. 종류는 기록된 AS-IS 경로를 판별하거나, 남은 지문·프로필로 정한다
    같은 이름 폴더가 여럿이면 최근 것을 먼저 옮기고, 이미 있는 파일은 덮지 않는다(남은 것은 <이름>/_old/ 에 둔다) */
export async function migrateProfileDirs(log = () => {}) {
  const exists = p => fs.stat(p).then(() => true, () => false);
  const moveTree = async (from, to) => {
    let left = 0;
    for (const e of await fs.readdir(from, { withFileTypes: true })) {
      const src = path.join(from, e.name), dst = path.join(to, e.name);
      if (!(await exists(dst))) { await fs.mkdir(to, { recursive: true }); await fs.rename(src, dst); }
      else if (e.isDirectory() && (await fs.stat(dst)).isDirectory()) left += await moveTree(src, dst);
      else left++;
    }
    if (!left) await fs.rmdir(from).catch(() => {});
    return left;
  };
  const moveDir = async (from, toDir, name, label) => {
    const left = await moveTree(from, toDir).catch(e => (log(`프로필 폴더 옮기기 실패 ${from}: ${e.message}`), -1));
    // 겹쳐서 못 옮긴 파일은 지우지 않고 <이름>/_old/<예전 폴더>/ 에 모아 둔다 (목록·다음 정리에 다시 안 걸리게)
    if (left > 0) await fs.mkdir(path.join(toDir, '_old'), { recursive: true }).then(() => fs.rename(from, path.join(toDir, '_old', path.basename(from)))).catch(() => {});
    log(left > 0 ? `프로필 폴더 ${path.basename(from)} → ${label} (겹친 파일 ${left}개는 ${label}_old/ 에 둠)` : `프로필 폴더 ${path.basename(from)} → ${label}`);
  };

  // 1) <이름>-<해시10>/ → <이름>/
  const old = [];
  for (const e of await fs.readdir(PROFILES_ROOT, { withFileTypes: true }).catch(() => [])) {
    const m = e.isDirectory() && e.name.match(/^(.+)-[0-9a-f]{10}$/);
    if (m) old.push({ dir: path.join(PROFILES_ROOT, e.name), name: safeName(m[1]), mtime: (await fs.stat(path.join(PROFILES_ROOT, e.name))).mtimeMs });
  }
  old.sort((a, b) => b.mtime - a.mtime);
  for (const o of old) {
    const P = filesIn(path.join(PROFILES_ROOT, o.name), o.name);
    const ren = async (a, b) => { if (await exists(a) && !(await exists(b))) await fs.rename(a, b); };
    await ren(path.join(o.dir, 'asis-profile.md'), path.join(o.dir, path.basename(P.profile)));
    await ren(path.join(o.dir, 'fingerprint.md'), path.join(o.dir, path.basename(P.fpMd)));
    if (await exists(path.join(o.dir, 'asis-profile.prev.md'))) {
      await fs.mkdir(path.join(o.dir, 'profile-history'), { recursive: true });
      await ren(path.join(o.dir, 'asis-profile.prev.md'), path.join(o.dir, 'profile-history', `${o.name}-profile-prev.md`));
    }
    await moveDir(o.dir, P.dir, o.name, `${o.name}/`);
  }

  // 2) <이름>/ → <종류>/<이름>/
  let moved = 0;
  for (const e of await fs.readdir(PROFILES_ROOT, { withFileTypes: true }).catch(() => [])) {
    if (!e.isDirectory() || KIND_DIRS.has(e.name) || e.name.startsWith('_') || e.name.startsWith('.')) continue;
    const from = path.join(PROFILES_ROOT, e.name), name = e.name;
    const paths = Object.entries(index).filter(([abs, v]) => v.dir === name || profileName(abs) === name).map(([abs]) => abs);
    let kind = paths.map(p => index[p]?.kind).find(isKind) || null;
    for (const p of paths) {
      if (kind) break;
      if ((await fs.stat(p).catch(() => null))?.isDirectory()) kind = (await detectKind(p)).kind;
    }
    if (!kind) {
      // AS-IS가 이 PC에 없으면 남은 지문·프로필로: JSP 화면이 있으면 후공정, Vert.x 흔적이 있으면 전공정
      const fp = JSON.parse(await fs.readFile(path.join(from, 'fingerprint.json'), 'utf8').catch(() => 'null'));
      const prof = await fs.readFile(path.join(from, `${name}-profile.md`), 'utf8').catch(() => '');
      if (fp?.jsp?.total) kind = 'post';
      else if (fp?.routes?.length || fp?.buses?.length || /vert\.?x/i.test(prof)) kind = 'pre';
      else if (/\.jsp\b|JSP/.test(prof) || await exists(path.join(from, 'screens'))) kind = 'post';
    }
    if (!kind) { log(`프로필 폴더 ${name}/ 의 종류를 알 수 없어 그대로 둡니다 (프로젝트를 열어 종류를 고르면 옮겨집니다)`); continue; }
    await moveDir(from, kindDirOf(kind, name), name, `${KINDS[kind].dir}/${name}/`);
    for (const p of paths) index[p] = { ...index[p], dir: name, kind };
    moved++;
  }
  if (old.length || moved) {
    for (const [abs, v] of Object.entries(index)) v.dir = profileName(abs);
    await saveIndex();
  }
}

/** 프로필 목록: .profiles/<종류>/ 아래 프로젝트(폴더 이름)마다 지금 프로필과 쌓인 이력. kind 를 주면 그 종류만 */
export async function listProfiles(kind) {
  const out = [];
  for (const k of isKind(kind) ? [kind] : KIND_IDS) {
    const kdir = KINDS[k].dir, base = path.join(PROFILES_ROOT, kdir);
    for (const e of await fs.readdir(base, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory() || e.name.startsWith('_') || e.name.startsWith('.')) continue;
      const P = filesIn(path.join(base, e.name), e.name), at = `${kdir}/${e.name}`;
      const st = await fs.stat(P.profile).catch(() => null);
      const history = [];
      for (const h of await fs.readdir(P.history).catch(() => [])) {
        if (!h.endsWith('.md')) continue;
        const hs = await fs.stat(path.join(P.history, h)).catch(() => null);
        if (hs?.isFile()) history.push({ path: `${at}/profile-history/${h}`, file: h, mtime: hs.mtimeMs, size: hs.size });
      }
      history.sort((a, b) => b.mtime - a.mtime);
      const meta = JSON.parse(await fs.readFile(P.meta, 'utf8').catch(() => 'null'));
      const paths = Object.entries(index).filter(([, v]) => v.dir === e.name && v.kind === k).sort((a, b) => b[1].at - a[1].at).map(([p]) => p);
      out.push({
        kind: k, name: e.name, paths,
        profile: st ? { path: `${at}/${path.basename(P.profile)}`, file: path.basename(P.profile), mtime: st.mtimeMs, size: st.size, ok: meta?.validation?.ok ?? null } : null,
        history,
        notes: await fs.stat(path.join(P.dir, KINDS[k].notesDir)).then(() => true, () => false),
      });
    }
  }
  return out.sort((a, b) => (b.profile?.mtime ?? 0) - (a.profile?.mtime ?? 0) || a.name.localeCompare(b.name));
}

/** 쌓인 이력 하나를 지금 프로필로 불러온다. 지금 것은 이력에 쌓고, 불러온 파일은 이력에 그대로 남는다 */
export async function restoreProfile(asis, file) {
  const P = profilePaths(asis);
  const src = path.join(P.history, path.basename(String(file)));
  const text = await fs.readFile(src, 'utf8').catch(() => null);
  if (text == null) throw new Error(`이력 파일이 없습니다: ${file}`);
  if (await fs.stat(P.profile).then(() => true, () => false)) await fs.rename(P.profile, await historyPathFor(P, 'before-restore'));
  await fs.writeFile(P.profile, text);
  const meta = JSON.parse(await fs.readFile(P.meta, 'utf8').catch(() => 'null')) || {};
  await fs.writeFile(P.meta, JSON.stringify({ ...meta, asis: path.resolve(asis), restoredFrom: path.basename(src), restoredAt: Date.now(), validation: await validateProfile(text, path.resolve(asis)) }, null, 2));
  return readProfile(asis);
}

/** 예전 위치(TO-BE/.harness/)의 프로필을 콘솔로 한 번 복사해 온다. 같은 AS-IS로 분석한 것만. 원본은 지우지 않는다 */
async function importLegacyProfile(asis, tobe) {
  if (!tobe) return null;
  const P = profilePaths(asis), H = path.join(path.resolve(tobe), '.harness');
  const L = { profile: path.join(H, 'asis-profile.md'), meta: path.join(H, 'profile.json'), fpMd: path.join(H, 'fingerprint.md'), fpJson: path.join(H, 'fingerprint.json') };
  if (await fs.stat(P.profile).catch(() => null) || !(await fs.stat(L.profile).catch(() => null))) return null;
  const meta = JSON.parse(await fs.readFile(L.meta, 'utf8').catch(() => 'null'));
  if (meta?.asis && path.resolve(meta.asis) !== path.resolve(asis)) return null;
  await fs.mkdir(P.dir, { recursive: true });
  for (const k of ['profile', 'meta', 'fpMd', 'fpJson']) await fs.copyFile(L[k], P[k]).catch(() => {});
  return L.profile;
}

/* ---------- 이름 있는 프레임워크·라이브러리 단서 (있으면 참고, 없어도 지문은 동작) ---------- */
const MARKERS = [
  ['NEXCORE', /nexcore/i], ['eGovFrame', /egovframe/i], ['Anyframe', /anyframe/i], ['DevOn', /\bdevon/i], ['ProFrame', /proframe/i],
  ['Vert.x', /\bio\.vertx\b/], ['Vert.x Web Router', /io\.vertx\.[\w.]*web\.Router\b|\bRouter\.router\(/], ['Vert.x EventBus', /\beventBus\(\)/], ['Netty', /\bio\.netty\b/], ['RxJava', /\bio\.reactivex\b/],
  ['Quarkus', /\bio\.quarkus\b/], ['Spring WebFlux', /org\.springframework\.web\.reactive/],
  ['Spring MVC', /org\.springframework\.web/], ['Spring', /org\.springframework/], ['Struts 1', /org\.apache\.struts\.(action|tiles)/], ['Struts 2', /org\.apache\.struts2|com\.opensymphony\.xwork2/],
  ['iBatis', /com\.ibatis|<sqlMap\b|sqlMapClient/], ['MyBatis', /org\.apache\.ibatis|<mapper\s+namespace/], ['JPA/Hibernate', /org\.hibernate|javax\.persistence|jakarta\.persistence/],
  ['Tiles', /org\.apache\.tiles|tiles-definitions/], ['SiteMesh', /sitemesh/i], ['JSTL', /java\.sun\.com\/jsp\/jstl|jakarta\.tags\.core/],
  ['jQuery', /jquery/i], ['Nexacro', /nexacro|\.xfdl\b/i], ['MiPlatform/XPlatform', /miplatform|xplatform|tobesoft/i], ['WebSquare', /websquare|inswave/i],
  ['IBSheet', /ibsheet/i], ['RealGrid', /realgrid/i], ['AUIGrid', /auigrid/i], ['Dhtmlx', /dhtmlx/i], ['JEUS', /\bjeus\b/i], ['WebLogic', /weblogic/i],
];
const STATIC_EXT = new Set(['js', 'css', 'png', 'gif', 'jpg', 'jpeg', 'svg', 'ico', 'bmp', 'webp', 'woff', 'woff2', 'ttf', 'eot', 'otf', 'map', 'swf', 'mp3', 'mp4', 'pdf', 'xls', 'xlsx', 'doc', 'docx', 'ppt', 'pptx', 'hwp', 'zip', 'txt', 'csv', 'java', 'length', 'value', 'val', 'html']);
const ANNO_SKIP = new Set(['Override', 'SuppressWarnings', 'Deprecated', 'FunctionalInterface', 'SafeVarargs']);
const CALL_SKIP = new Set(['function', 'return', 'typeof', 'alert', 'confirm', 'parseInt', 'parseFloat', 'setTimeout', 'setInterval', 'String', 'Number', 'Array', 'Object', 'Date', 'Math', 'JSON', 'console', 'document', 'window', 'jQuery', 'escape', 'unescape', 'encodeURIComponent', 'decodeURIComponent', 'isNaN', 'eval', 'switch', 'catch', 'while', 'Boolean', 'RegExp', 'Error']);

/** 이름별로 세고 첫 예시 파일을 기억하는 집계기 */
function tally() {
  const m = new Map();
  return {
    add(key, file, n = 1) { if (!key) return; const e = m.get(key) || { n: 0, files: 0, ex: file, last: null }; e.n += n; if (e.last !== file) { e.files++; e.last = file; } m.set(key, e); },
    top(k = 20, by = 'files') { return [...m.entries()].sort((a, b) => b[1][by] - a[1][by] || b[1].n - a[1].n).slice(0, k).map(([key, e]) => ({ key, n: e.n, files: e.files, ex: e.ex })); },
    get size() { return m.size; },
  };
}

const stripVer = s => s.replace(/[-_]v?\d[\w.]*$/, '');
const topDir = rel => rel.split(/[\\/]/).slice(0, 2).join('/');
const isFragment = rel => /(^|\/)(include|includes|inc|common|layout|layouts|tiles|decorators?|fragment|frame)s?\//i.test(rel) || /(^|\/)_|[_-]inc\.|\.(jspf|inc)$/i.test(rel);
const isVendorJs = rel => /(\.min\.js$|jquery|bootstrap|lodash|moment|vendor|lib\/|libs\/|plugins?\/|external\/)/i.test(rel);

/**
 * AS-IS를 훑어 프레임워크 단서를 모은다. LLM 없이 몇 초 안에 끝난다.
 * @returns {{ json: object, md: string }}
 */
export async function fingerprint(root, onProgress = () => {}, { focus = [], kind = null } = {}) {
  const files = []; const extCount = {}; const dirFiles = {};
  async function go(dir) {
    let ents; try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (files.length >= MAX_FILES) return;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) await go(p); continue; }
      if (!e.isFile()) continue;
      const rel = path.relative(root, p).split(path.sep).join('/');
      const ext = path.extname(e.name).toLowerCase() || '(없음)';
      extCount[ext] = (extCount[ext] || 0) + 1;
      const td = topDir(path.dirname(rel) === '.' ? '(루트)' : path.dirname(rel));
      (dirFiles[td] ||= {})[ext] = (dirFiles[td][ext] || 0) + 1;
      files.push({ rel, abs: p, ext });
    }
  }
  await go(root);
  onProgress(`파일 ${files.length}개${files.length >= MAX_FILES ? ' (상한 도달, 일부만)' : ''}`);

  const T = {
    imports: tally(), supers: tally(), annos: tally(), sigs: tally(),
    taglibs: tally(), includes: tally(), scripts: tally(), urls: tally(), jsCalls: tally(),
    xml: tally(), webxml: tally(), jars: tally(), deps: tally(), markers: tally(),
    routes: tally(), buses: tally(),
  };
  const jsps = [], entries = [];

  let read = 0;
  for (const f of files) {
    const base = path.basename(f.rel);
    if (f.ext === '.jar') { T.jars.add(stripVer(base.replace(/\.jar$/i, '')), f.rel); continue; }
    if (!TEXT_EXT.has(f.ext)) continue;
    let s;
    try {
      const h = await fs.open(f.abs, 'r');
      try { const buf = Buffer.alloc(MAX_READ); const { bytesRead } = await h.read(buf, 0, MAX_READ, 0); s = buf.subarray(0, bytesRead).toString('utf8'); }
      finally { await h.close(); }
    } catch { continue; }
    if (++read % 2000 === 0) onProgress(`읽는 중 ${read}개…`);

    for (const [name, re] of MARKERS) if (re.test(s) || re.test(f.rel)) T.markers.add(name, f.rel);

    if (f.ext === '.java') {
      for (const m of s.matchAll(/^\s*import\s+(?:static\s+)?([\w.]+)\s*;/gm)) {
        const pkg = m[1]; if (pkg.startsWith('java.')) continue;
        T.imports.add(pkg.split('.').slice(0, 3).join('.'), f.rel);
      }
      for (const m of s.matchAll(/\b(?:class|interface)\s+\w+(?:<[^>{]*>)?\s+extends\s+([\w.]+)/g)) T.supers.add('extends ' + m[1].split('.').pop(), f.rel);
      for (const m of s.matchAll(/\bimplements\s+([\w.,\s<>]+?)\s*\{/g)) for (const t of m[1].split(',')) { const n = t.replace(/<.*$/, '').trim().split('.').pop(); if (n) T.supers.add('implements ' + n, f.rel); }
      for (const m of s.matchAll(/@([A-Z]\w+)/g)) if (!ANNO_SKIP.has(m[1])) T.annos.add('@' + m[1], f.rel);
      // 코드 안의 진입점 등록문 (화면 파일이 없는 백엔드: Vert.x Router·EventBus, 어노테이션 매핑)
      let entry = 0;
      for (const m of s.matchAll(/\.(get|post|put|delete|patch|head|options|route|routeWithRegex)\s*\(\s*(?:HttpMethod\.\w+\s*,\s*)?"(\/[^"]*)"/g)) { T.routes.add(`${m[1] === 'route' || m[1] === 'routeWithRegex' ? '' : m[1].toUpperCase() + ' '}${m[2]}`, f.rel); entry++; }
      for (const m of s.matchAll(/@(Get|Post|Put|Delete|Patch|Request)Mapping\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?\{?\s*"([^"]+)"/g)) { T.routes.add(`${m[1] === 'Request' ? '' : m[1].toUpperCase() + ' '}${m[2]}`, f.rel); entry++; }
      for (const m of s.matchAll(/\.(consumer|localConsumer|send|request|publish)\s*\(\s*"([^"]+)"/g)) { T.buses.add(`${/consumer/i.test(m[1]) ? '받음' : '보냄'} ${m[2]}`, f.rel); if (/consumer/i.test(m[1])) entry++; }
      if (entry) entries.push({ rel: f.rel, size: s.length, n: entry });
      // public 메서드 파라미터 타입 모양 — 프레임워크 고유의 요청/응답 객체가 여기서 드러난다
      for (const m of s.matchAll(/public\s+(?:static\s+)?(?:final\s+)?([\w.<>\[\], ?]+?)\s+\w+\s*\(([^)]*)\)\s*(?:throws\s+[\w.,\s]+)?\{/g)) {
        const params = m[2].trim(); if (!params) continue;
        const types = params.split(',').map(p => p.trim().replace(/^(final\s+)?/, '').replace(/@\w+(\([^)]*\))?\s*/g, '').split(/\s+/).slice(0, -1).join(' ').replace(/<.*>/, '<…>')).filter(Boolean);
        if (types.length && types.every(t => !/^(String|int|long|boolean|Integer|Long|double|Object|Map|List)(<…>)?(\[\])?$/.test(t))) T.sigs.add(`${m[1].split('.').pop().replace(/<.*>/, '<…>')} (${types.join(', ')})`, f.rel);
      }
    }

    if (['.jsp', '.jspf', '.inc', '.tag', '.html', '.htm'].includes(f.ext)) {
      if (f.ext === '.jsp') jsps.push({ rel: f.rel, size: s.length });
      for (const m of s.matchAll(/<%@\s*taglib\s[^%]*?uri\s*=\s*["']([^"']+)["'][^%]*?prefix\s*=\s*["']([^"']+)["']/g)) T.taglibs.add(`${m[2]}: ${m[1]}`, f.rel);
      for (const m of s.matchAll(/<%@\s*taglib\s[^%]*?prefix\s*=\s*["']([^"']+)["'][^%]*?(?:uri|tagdir)\s*=\s*["']([^"']+)["']/g)) T.taglibs.add(`${m[1]}: ${m[2]}`, f.rel);
      for (const m of s.matchAll(/<%@\s*page\s[^%]*?import\s*=\s*["']([^"']+)["']/g)) for (const c of m[1].split(',')) { const pkg = c.trim(); if (pkg && !pkg.startsWith('java.')) T.imports.add(pkg.split('.').slice(0, 3).join('.'), f.rel); }
      for (const m of s.matchAll(/<%@\s*include\s+file\s*=\s*["']([^"']+)["']|<jsp:include\s+page\s*=\s*["']([^"'<]+)["']|<c:import\s+url\s*=\s*["']([^"'$]+)["']/g)) T.includes.add(m[1] || m[2] || m[3], f.rel);
      for (const m of s.matchAll(/<script[^>]+src\s*=\s*["']([^"']+)["']/gi)) T.scripts.add(m[1].replace(/\?.*$/, '').replace(/<%=?[^%]*%>|\$\{[^}]*\}/g, '…').split('/').slice(-2).join('/'), f.rel);
    }
    if (['.jsp', '.jspf', '.inc', '.js', '.html', '.htm', '.xjs', '.xfdl'].includes(f.ext) && !isVendorJs(f.rel)) {
      // 화면에서 서버를 부르는 URL 모양 (확장자별) + 자주 부르는 함수 — 공통 통신 함수가 보통 여기서 드러난다
      // 확장자를 미리 정하지 않는다: 정적 파일만 빼고 문자열 끝 확장자를 센다 (*.do, *.act, *.nx …)
      for (const m of s.matchAll(/["'`]([^"'`\s()]*\.([A-Za-z]{2,6}))(?:\?[^"'`]*)?["'`]/g)) { const e = m[2].toLowerCase(); if (!STATIC_EXT.has(e) && !/^[\w$]+(\.[\w$]+){2,}$/.test(m[1])) T.urls.add('*.' + e, f.rel); }
      for (const m of s.matchAll(/(?<![\w$.])([a-zA-Z_$][\w$]{3,}(?:\.[a-zA-Z_$][\w$]*)?)\s*\(/g)) { const n = m[1]; const head = n.split('.')[0]; if (!CALL_SKIP.has(head) && !/^(if|for|function)$/.test(n)) T.jsCalls.add(n, f.rel); }
    }

    if (f.ext === '.xml' || f.ext === '.tld') {
      const body = s.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, '');
      const doctype = body.match(/<!DOCTYPE\s+[\w:.-]+\s+PUBLIC\s+["']([^"']+)["']/i)?.[1];
      const root = body.replace(/<!DOCTYPE[\s\S]*?>/i, '').match(/<([\w:.-]+)[\s>]/)?.[1];
      const ns = body.match(/<[\w:.-]+[^>]*\sxmlns\s*=\s*["']([^"']+)["']/)?.[1];
      if (root) T.xml.add(`<${root}>${doctype ? `  DOCTYPE "${doctype}"` : ns ? `  xmlns="${ns}"` : ''}`, f.rel);
      if (base === 'web.xml') {
        for (const m of s.matchAll(/<(servlet-class|filter-class|listener-class)>\s*([^<\s]+)\s*</g)) T.webxml.add(`${m[1]}: ${m[2]}`, f.rel);
        for (const m of s.matchAll(/<url-pattern>\s*([^<\s]+)\s*</g)) T.webxml.add(`url-pattern: ${m[1]}`, f.rel);
      }
      if (base === 'pom.xml') for (const m of s.matchAll(/<groupId>([^<]+)<\/groupId>\s*<artifactId>([^<]+)<\/artifactId>/g)) T.deps.add(`${m[1]}:${m[2]}`, f.rel);
    }
    if (f.ext === '.gradle') for (const m of s.matchAll(/["']([\w.-]+):([\w.-]+):[^"']+["']/g)) T.deps.add(`${m[1]}:${m[2]}`, f.rel);
  }
  onProgress(`텍스트 파일 ${read}개 분석`);

  // 샘플 JSP: 조각(include·layout) 빼고, 크기 분위수 + 서로 다른 폴더에서 고른다
  // 스캔 대상 폴더가 있으면 그 안의 화면에서 고른다 (없으면 전체)
  const inFocus = rel => !focus.length || focus.some(d => rel === d || rel.startsWith(d + '/'));
  const allPages = jsps.filter(j => !isFragment(j.rel));
  const pages = (allPages.some(j => inFocus(j.rel)) ? allPages.filter(j => inFocus(j.rel)) : allPages).sort((a, b) => a.size - b.size);
  const samples = []; const seenDir = new Set();
  for (const q of [0.5, 0.75, 0.9, 0.3, 0.6, 0.95, 0.4, 0.8]) {
    if (kind === 'pre' || !pages.length || samples.length >= 6) break; // 전공정은 화면 샘플 없음
    let i = Math.min(pages.length - 1, Math.floor(pages.length * q));
    for (let k = 0; k < pages.length && (seenDir.has(path.dirname(pages[i].rel)) || samples.includes(pages[i].rel)); k++) i = (i + 1) % pages.length;
    if (!samples.includes(pages[i].rel)) { samples.push(pages[i].rel); seenDir.add(path.dirname(pages[i].rel)); }
  }

  // 화면 파일이 없거나 적으면 진입점 등록문이 많은 자바 파일에서 추적용 샘플을 고른다 (서로 다른 폴더)
  const entrySamples = [];
  if (kind !== 'post' && samples.length < 2) { // 후공정은 화면 샘플만
    const seen = new Set();
    for (const e of entries.filter(x => inFocus(x.rel)).concat(entries.filter(x => !inFocus(x.rel))).sort((a, b) => b.n - a.n)) {
      if (entrySamples.length >= 6) break;
      if (seen.has(path.dirname(e.rel))) continue;
      entrySamples.push(e.rel); seen.add(path.dirname(e.rel));
    }
  }

  const json = {
    root, createdAt: Date.now(), files: files.length, textFilesRead: read, truncated: files.length >= MAX_FILES,
    extensions: Object.entries(extCount).sort((a, b) => b[1] - a[1]).slice(0, 25),
    dirs: Object.entries(dirFiles).map(([d, ex]) => [d, Object.values(ex).reduce((a, b) => a + b, 0), Object.entries(ex).sort((a, b) => b[1] - a[1]).slice(0, 4)]).sort((a, b) => b[1] - a[1]).slice(0, 25),
    markers: T.markers.top(30), imports: T.imports.top(35), supers: T.supers.top(30), signatures: T.sigs.top(15), annotations: T.annos.top(20),
    taglibs: T.taglibs.top(15), includes: T.includes.top(15), scripts: T.scripts.top(15), urls: T.urls.top(12), jsCalls: T.jsCalls.top(25),
    xml: T.xml.top(25), webxml: T.webxml.top(25), jars: T.jars.top(40), deps: T.deps.top(40),
    routes: T.routes.top(40), buses: T.buses.top(30), entryFiles: entries.length, entrySamples,
    entryList: kind === 'post' ? [] : [...entries].sort((a, b) => a.rel.localeCompare(b.rel)).slice(0, 400).map(e => [e.rel, e.n]),
    jsp: { total: jsps.length, pages: pages.length, samples }, focus,
  };
  return { json, md: fingerprintMd(json) };
}

function fingerprintMd(j) {
  const L = [];
  const sec = (title, rows, fmt) => { if (!rows?.length) return; L.push(`\n## ${title}`); for (const r of rows) L.push('- ' + fmt(r)); };
  const cnt = r => `${r.key} — 파일 ${r.files}개 · 예: \`${r.ex}\``;
  L.push(`# AS-IS 지문 (하네스 자동 추출)`, `루트: ${j.root}`, `파일 ${j.files}개${j.truncated ? ' (상한 도달, 일부만)' : ''} · 텍스트 ${j.textFilesRead}개 분석${j.jsp.total ? ` · JSP ${j.jsp.total}개(조각 제외 ${j.jsp.pages}개)` : ''}${j.entryFiles ? ` · 진입점 등록문이 있는 자바 파일 ${j.entryFiles}개` : ''}`);
  L.push(`확장자: ${j.extensions.map(([e, n]) => `${e} ${n}`).join(', ')}`);
  sec('폴더 (상위 2단계, 파일 많은 순)', j.dirs, ([d, n, ex]) => `${d} — ${n}개 (${ex.map(([e, c]) => `${e} ${c}`).join(', ')})`);
  sec('이름 있는 프레임워크·라이브러리 단서 (문자열이 나온 파일 수)', j.markers, r => `${r.key} — ${r.files}개 · 예: \`${r.ex}\``);
  sec('import 상위 패키지 (java.* 제외)', j.imports, cnt);
  sec('상속·구현 (기반 클래스가 곧 계층 구조)', j.supers, cnt);
  sec('자주 나오는 public 메서드 시그니처 (요청/응답 객체 모양)', j.signatures, cnt);
  sec('어노테이션', j.annotations, cnt);
  sec('코드에 등록된 HTTP 진입점 (Router·매핑 어노테이션)', j.routes, cnt);
  sec('EventBus 주소 (받음 = consumer 등록, 보냄 = send·request·publish)', j.buses, cnt);
  sec('XML 종류 (루트 요소 · DOCTYPE/네임스페이스)', j.xml, cnt);
  sec('web.xml', j.webxml, r => `${r.key}`);
  sec('JSP taglib', j.taglibs, cnt);
  sec('JSP include 대상', j.includes, cnt);
  sec('화면 script src', j.scripts, cnt);
  sec('화면에서 쓰는 URL 확장자', j.urls, r => `${r.key} — 파일 ${r.files}개 · 예: \`${r.ex}\``);
  sec('화면 JS에서 자주 부르는 함수 (공통 통신·유틸 후보)', j.jsCalls, cnt);
  sec('라이브러리 jar', j.jars, r => `${r.key}`);
  sec('빌드 의존성', j.deps, r => `${r.key}`);
  if (j.focus?.length) L.push(`\n## 주 이관 대상 폴더\n${j.focus.map(d => `- \`${d}/\``).join('\n')}\n같은 이름의 파일이 다른 폴더에도 있을 수 있다. 추적용 샘플은 이 폴더에서 골랐다.`);
  if (j.jsp.samples.length) { L.push('\n## 추적용 샘플 화면 파일 (크기·폴더 분산)'); for (const s of j.jsp.samples) L.push(`- \`${s}\``); }
  if (j.entrySamples?.length) { L.push('\n## 추적용 샘플 진입점 파일 (등록문 많은 순·폴더 분산)'); for (const s of j.entrySamples) L.push(`- \`${s}\``); }
  if (j.entryList?.length) {
    L.push(`\n## 진입점 등록문이 있는 자바 파일 (정규식으로 찾은 후보${j.entryFiles > j.entryList.length ? `, ${j.entryFiles}개 중 ${j.entryList.length}개` : ` ${j.entryList.length}개`} · 경로순)`);
    L.push('라우트(get/post/route…)·매핑 어노테이션·EventBus consumer 를 문자열로 찾은 것이다. 사내 방식으로 등록하는 진입점은 빠져 있을 수 있다.');
    for (const [rel, n] of j.entryList) L.push(`- \`${rel}\` — 등록문 ${n}개`);
  }
  return L.join('\n') + '\n';
}

/* ---------- 프로필 검증: 형식·근거 경로를 코드로 확인 ---------- */
export const PROFILE_SECTIONS = ['프레임워크 식별', '구조와 호출 흐름', '의존성 찾는 법', 'AS-IS → TO-BE 대응표', '공통 처리', '추적 예시', '주의·미확인'];
/** 전공정 프로필은 8번 "진입점 파일"이 더 있다 — 이 레포에서 따로 분석할 소스 목록. 하네스가 이 목록으로 파일 목록을 만든다 */
export const PRE_ENTRY_SECTION = '진입점 파일';
const profileSectionsOf = kind => (kind === 'pre' ? [...PROFILE_SECTIONS, PRE_ENTRY_SECTION] : PROFILE_SECTIONS);

/** 전공정 프로필 "## 8. 진입점 파일" 의 .java 경로 중 AS-IS에 실제로 있는 것 (AS-IS 기준 상대 경로, / 구분) */
export async function profileEntryFiles(text, asis) {
  const s = String(text || '');
  const at = s.search(/^##\s*8\./m);
  if (at < 0) return [];
  const rest = s.slice(at).replace(/^[^\n]*\n?/, '');
  const end = rest.search(/^##\s/m);
  const { found } = await citedPaths(end < 0 ? rest : rest.slice(0, end), asis);
  const root = path.resolve(asis);
  const rels = found.filter(p => /\.java$/i.test(p))
    .map(p => (p.startsWith(root) ? path.relative(root, p) : p.replace(/^\/+/, '')).split(path.sep).join('/'));
  return [...new Set(rels)];
}
export const PROFILE_LIMIT = { minCited: 3 };
const PATH_EXT = /\.(java|jsp|jspf|inc|tag|tld|xml|js|properties|sql|xfdl|xjs|html?|gradle)$/i;

/** 백틱으로 감싼 파일 경로 후보 중 AS-IS에 실제로 있는 것 / 없는 것. TO-BE 파일(`TO-BE:…`)은 세지 않는다 */
export async function citedPaths(text, asis) {
  const cands = new Set();
  for (const m of String(text || '').matchAll(/`([^`\s]+)`/g)) {
    let p = m[1].replace(/:\d+(-\d+)?$/, '').replace(/[),.;]+$/, '');
    if (/^TO-BE:/i.test(p) || /[*?{}$<>|]|^https?:/.test(p) || !PATH_EXT.test(p)) continue; // 확장자로 끝나는 것만 파일 경로로 본다
    cands.add(p);
  }
  const found = [], missing = [];
  for (const p of cands) {
    const rel = asis && p.startsWith(asis) ? path.relative(asis, p) : p.replace(/^\/+/, '');
    const abs = asis ? path.resolve(asis, rel) : '';
    const ok = !!asis && (abs === asis || abs.startsWith(asis + path.sep)) && await fs.stat(abs).then(s => s.isFile(), () => false);
    (ok ? found : missing).push(p);
  }
  return { found, missing };
}

/** 대략의 토큰 수 (한글 1자 ≈ 1토큰, 영문·코드 약 3.5자 ≈ 1토큰). 화면·로그 표시용 */
export function estimateTokens(text) {
  const s = String(text || '');
  let wide = 0;
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x7f) wide++;
  return Math.round(wide + (s.length - wide) / 3.5);
}

/**
 * md 문서 공통 검증: 섹션 제목(## 1. ~ ## n.), 백틱 근거 경로가 AS-IS에 실제로 있는지.
 * 길이로는 실패·경고하지 않는다 — 내용이 맞으면 길어도 된다. 길이는 chars·tokens 로 알려 주기만 한다
 * spec: { sections: 이름 배열, minCited, what: '프로필'|'노트'|… }
 */
export async function validateDoc(text, asis, spec) {
  const { sections, minCited = 0, what = '문서' } = spec;
  const errors = [], warnings = [];
  if (!text?.trim()) return { ok: false, errors: [`${what} 파일이 비어 있습니다`], warnings, cited: 0, found: 0, chars: 0 };
  sections.forEach((name, i) => {
    if (!new RegExp(`^##\\s*${i + 1}\\.`, 'm').test(text)) errors.push(`섹션 없음: "## ${i + 1}. ${name}"`);
  });
  const chars = text.length;
  // 백틱 안의 파일 경로가 AS-IS에 실제로 있는지 — LLM이 코드를 안 보고 지어낸 문서를 걸러 낸다
  const { found, missing } = await citedPaths(text, asis);
  if (found.length < minCited) errors.push(`근거 파일 경로 부족: AS-IS에 실제로 있는 경로가 ${found.length}개 (최소 ${minCited}개). 경로는 AS-IS 기준 상대 경로를 백틱으로 감싸야 합니다`);
  if (missing.length) warnings.push(`AS-IS에 없는 경로 ${missing.length}개: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ' …' : ''}`);
  return { ok: !errors.length, errors, warnings, cited: found.length + missing.length, found: found.length, chars, tokens: estimateTokens(text) };
}

export async function validateProfile(text, asis, kind = kindOf(asis)) {
  const v = await validateDoc(text, asis, { sections: profileSectionsOf(kind), ...PROFILE_LIMIT, what: '프로필' });
  if (kind === 'pre' && text?.trim()) {
    const entries = await profileEntryFiles(text, asis);
    v.entries = entries.length;
    if (!entries.length) { v.errors.push('"## 8. 진입점 파일"에 AS-IS에 실제로 있는 .java 경로가 없습니다. 분석할 파일 목록을 만들 수 없습니다'); v.ok = false; }
  }
  return v;
}

/* ---------- 분석 노트·분석 요약 검증 (노트 섹션은 종류마다 다르다: kinds.mjs) ---------- */
export const NOTE_LIMIT = { minCited: 2 };
export const SUMMARY_SECTIONS = ['대상', '새로 알게 된 것', '프로필 변경', '규칙 문서 제안', '다음 라운드 추천', '미확인·충돌'];
export const SUMMARY_LIMIT = { minCited: 0 };
export const validateNote = (text, asis, kind = kindOf(asis)) => validateDoc(text, asis, { sections: KINDS[kind]?.noteSections ?? [], ...NOTE_LIMIT, what: '노트' });
export const validateSummary = (text, asis) => validateDoc(text, asis, { sections: SUMMARY_SECTIONS, ...SUMMARY_LIMIT, what: '요약' });

/* ---------- 분석 노트 요지 (목록 화면용, LLM 없음) ----------
   노트 형식(kinds.mjs noteSections)에서 화면 한 줄에 필요한 것만 뽑는다:
   요약 첫 줄 · 서버 호출(API) · 호출 사슬의 비즈니스 로직 파일 · 데이터(SQL·외부 연동) 파일 · TO-BE API 수 */
const NOTE_PARTS = {
  // 섹션 번호: 요약, API 표, 호출 사슬, 데이터, TO-BE 설계안
  post: { summary: 1, apis: 3, chain: 4, data: 5, tobe: 6 },
  pre: { summary: 1, apis: 2, chain: 4, data: 6, tobe: 7 },
};
const noteSection = (text, n) => {
  const m = new RegExp(`^##\\s*${n}\\.[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'm').exec(text);
  return m ? m[1] : '';
};
const tableRows = sec => {
  const rows = sec.split('\n').map(l => l.trim()).filter(l => l.startsWith('|'))
    .map(l => l.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
  if (rows.length < 2 || !rows[1].every(c => /^:?-{2,}:?$/.test(c))) return { head: [], body: [] };
  return { head: rows[0], body: rows.slice(2) };
};
const ticks = sec => [...new Set([...sec.matchAll(/`([^`\n]+)`/g)].map(m => m[1].trim()).filter(t => /[\\/]|\.\w{2,5}$/.test(t)))];
const isEmptyCell = c => !c || /^[-–—]$|^없음/.test(c);

/** TO-BE 설계안의 API 목록 표: | # | HTTP | 경로 | 기능 | 요청 DTO | 응답 DTO | AS-IS 출처 | … 행마다 { method, path, name, req, res, source }.
    머리줄이 있으면 그 칸 이름으로, 없으면 HTTP 방식 칸 다음을 경로·기능·요청·응답으로 본다 */
function tobeApiRows(sec) {
  const METHOD = /^(GET|POST|PUT|PATCH|DELETE)$/i;
  const cells = l => l.slice(l.indexOf('|')).trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim().replace(/`/g, ''));
  const lines = sec.split('\n').filter(l => l.includes('|'));
  let head = null;
  const out = [];
  for (const l of lines) {
    const c = cells(l);
    if (c.every(x => /^:?-{2,}:?$/.test(x) || !x)) continue;
    const m = c.findIndex(x => METHOD.test(x));
    if (m < 0) { if (c.some(x => /HTTP|경로/.test(x))) head = c; continue; }
    const col = re => (head ? head.findIndex(h => re.test(h)) : -1);
    const at = (re, d) => { const i = col(re); return (i >= 0 ? c[i] : c[d]) ?? ''; };
    const src = col(/출처/);
    out.push({
      method: c[m].toUpperCase(),
      path: at(/경로/, m + 1),
      name: at(/기능/, m + 2),
      req: at(/요청/, m + 3),
      res: at(/응답/, m + 4),
      source: src >= 0 ? c[src] ?? '' : '',
    });
  }
  const dash = v => (isEmptyCell(v) ? '' : v);
  return out.filter(r => r.path && !/^[-–—]$/.test(r.path)).map(r => ({ ...r, name: dash(r.name), req: dash(r.req), res: dash(r.res) }));
}

/** TO-BE 설계안의 DTO 표: 표 바로 위 줄의 이름(백틱·굵게·### 제목) → [{ field, type, required, desc }] */
function dtoTables(sec) {
  const dtos = {};
  let label = '', cur = null, head = null;
  for (const raw of sec.split('\n')) {
    const l = raw.trim();
    if (!l.startsWith('|')) {
      cur = null; head = null;
      if (l) label = l;
      continue;
    }
    const c = l.replace(/^\||\|$/g, '').split('|').map(x => x.trim().replace(/`/g, ''));
    if (c.every(x => /^:?-{2,}:?$/.test(x))) continue;
    if (!head) {
      if (!c.some(x => /^필드/.test(x))) { head = []; continue; }
      head = c;
      const name = (/`([^`]+)`/.exec(label) || /\*\*([^*]+)\*\*/.exec(label) || /^#+\s*(\S+)/.exec(label) || /([A-Za-z_]\w*)\s*:?\s*$/.exec(label) || [])[1];
      if (name) cur = dtos[name.trim()] = [];
      continue;
    }
    if (!cur || !head.length) continue;
    const at = re => c[head.findIndex(h => re.test(h))] ?? '';
    cur.push({ field: at(/^필드/), type: at(/타입/), required: at(/필수/), desc: at(/설명/) });
  }
  return dtos;
}

/** 요청·응답 칸의 DTO 이름에 맞는 DTO 표. "WoSearchReq (쿼리)"처럼 덧붙인 글이 있어도 이름이 들어 있으면 맞춘다 */
function dtoFor(cell, dtos) {
  if (!cell) return null;
  const names = Object.keys(dtos).sort((a, b) => b.length - a.length);
  const name = names.find(n => cell === n) ?? names.find(n => new RegExp(`(^|[^\\w])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\w]|$)`).test(cell));
  return name ? { name, fields: dtos[name] } : null;
}

/** AS-IS 출처 칸에서 SQL ID 후보: URL(/·.do)·RFC 함수(Z_·BAPI_)·라벨을 뺀 나머지 식별자 */
const sqlIdCandidates = source => [...new Set(String(source).split(/[\s,·;]+|\+/)
  .map(t => t.replace(/^(SQL\s*ID|SQL|ID)\s*[:=]?/i, '').replace(/[()[\]]/g, '').trim())
  .filter(t => /^[A-Za-z_][\w.-]*$/.test(t) && !/\//.test(t) && !/\.(do|jsp|action|json)$/i.test(t))
  .filter(t => !/^(Z|Y)_|^BAPI_|^RFC$|^RFC_|^SQL$|^ID$/i.test(t)))];

export function noteDigest(text, kind, file = '') {
  const P = NOTE_PARTS[kind] ?? NOTE_PARTS.post;
  const t = String(text || '');
  const summary = (noteSection(t, P.summary).split('\n').map(l => l.replace(/^\s*[-*]\s*/, '').trim()).find(Boolean) ?? '').replace(/`/g, '');
  // API: 표에서 URL·경로 칸 (전공정은 방식 칸을 앞에 붙인다)
  const { head, body } = tableRows(noteSection(t, P.apis));
  const urlCol = head.findIndex(h => /URL|경로|주소/.test(h));
  const methodCol = kind === 'pre' ? head.findIndex(h => /방식/.test(h)) : -1;
  const trigCol = head.findIndex(h => /트리거/.test(h));
  const apis = urlCol < 0 ? [] : body
    .map(r => ({ api: [methodCol >= 0 ? r[methodCol] : '', r[urlCol]].filter(c => !isEmptyCell(c)).join(' ').replace(/`/g, ''), trigger: trigCol >= 0 && !isEmptyCell(r[trigCol]) ? r[trigCol] : '' }))
    .filter(a => a.api);
  const self = String(file).replace(/\\/g, '/');
  const logic = ticks(noteSection(t, P.chain)).filter(p => p !== self);
  const dataSec = noteSection(t, P.data);
  const data = ticks(dataSec);
  const tobeSec = noteSection(t, P.tobe);
  const dtos = dtoTables(tobeSec);
  const dataLines = dataSec.split('\n').map(l => l.trim()).filter(Boolean);
  const tobe = tobeApiRows(tobeSec).map(r => ({
    ...r,
    reqDto: dtoFor(r.req, dtos),
    resDto: dtoFor(r.res, dtos),
    // 쿼리: 출처 칸의 SQL ID마다 데이터 섹션에서 그 ID가 나온 줄 (원문 위치 파일:줄이 있으면 함께)
    sql: sqlIdCandidates(r.source).map(id => {
      const tail = id.split('.').pop();
      const line = dataLines.find(l => l.includes(id)) ?? dataLines.find(l => new RegExp(`(^|[^\\w])${tail}([^\\w]|$)`).test(l));
      if (!line) return { id, note: '', path: '', line: 0 };
      const loc = /`([^`\n]+\.xml)(?::(\d+))?`|([\w./-]+\.xml):(\d+)/.exec(line);
      return { id, note: line.replace(/^[-*]\s*/, ''), path: loc ? loc[1] || loc[3] : '', line: loc ? Number(loc[2] || loc[4]) || 0 : 0 };
    }),
  }));
  return { summary, apis, logic, data, tobe, tobeApis: tobe.length };
}

/** SQL 원문: 노트가 가리킨 매퍼(없으면 노트 데이터 섹션의 .xml)에서 id="…" 문장을 찾아 그대로 (<include refid>는 같은 파일의 <sql>로 펼친다) */
const SQL_TAGS = 'select|insert|update|delete|procedure|statement|sql';
export async function readSqlText(asis, files, id) {
  const tail = String(id).split('.').pop();
  for (const rel of [...new Set(files.filter(Boolean))]) {
    const abs = path.resolve(asis, rel);
    if (!abs.startsWith(path.resolve(asis) + path.sep)) continue;
    const xml = await fs.readFile(abs, 'utf8').catch(() => null);
    if (!xml) continue;
    const stmt = id => new RegExp(`<(${SQL_TAGS})\\b[^>]*\\bid\\s*=\\s*"${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>([\\s\\S]*?)</\\1>`).exec(xml);
    const m = stmt(tail);
    if (!m) continue;
    let body = m[2];
    // 들여쓰기를 맞춰 펼친다 (조각 안의 줄들을 include 자리 들여쓰기로)
    const unindent = t => { const ls = t.replace(/^\s*\n|\s+$/g, '').split('\n'); const n = Math.min(...ls.filter(l => l.trim()).map(l => /^\s*/.exec(l)[0].length)); return ls.map(l => l.slice(n)); };
    for (let i = 0; i < 3; i++) body = body.replace(/^([ \t]*)<include\s+refid\s*=\s*"([^"]+)"\s*\/>/gm, (all, pad, ref) => { const r = stmt(ref.split('.').pop()); return r ? unindent(r[2]).map(l => pad + l).join('\n') : all; });
    const lineNo = xml.slice(0, m.index).split('\n').length;
    const text = body.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const lines = text.replace(/^\s*\n|\s+$/g, '').split('\n');
    const indent = Math.min(...lines.filter(l => l.trim()).map(l => /^\s*/.exec(l)[0].length));
    return { path: rel, line: lineNo, tag: m[1], text: lines.map(l => l.slice(indent)).join('\n') };
  }
  return null;
}

/** AS-IS의 프로필 상태 (화면 표시·작업 생성용). legacyTobe를 주면 예전 위치의 프로필을 가져온다 */
export async function readProfile(asis, legacyTobe = '') {
  const importedFrom = await importLegacyProfile(asis, legacyTobe).catch(() => null);
  const P = profilePaths(asis);
  const text = await fs.readFile(P.profile, 'utf8').catch(() => null);
  const meta = JSON.parse(await fs.readFile(P.meta, 'utf8').catch(() => 'null'));
  const fpExists = await fs.stat(P.fpMd).then(() => true, () => false);
  const base = { kind: P.kind, rel: P.rel, path: P.profile, name: P.name, file: path.basename(P.profile), fpFile: path.basename(P.fpMd), meta, fingerprint: fpExists, ...(importedFrom && { importedFrom }) };
  if (text == null) return { exists: false, ...base };
  const st = await fs.stat(P.profile);
  return {
    exists: true, ...base, text, updatedAt: st.mtimeMs,
    asisMatches: true, // 폴더 이름으로 찾으므로 경로가 달라도 같은 프로젝트로 본다 (meta.asis 는 분석한 경로 기록)
    validation: await validateProfile(text, path.resolve(asis)),
  };
}
