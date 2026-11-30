// 아카이브 — AS-IS 전체에서 여러 화면이 같이 쓰는 API·SQL·RFC·JS 함수를 모은 카탈로그.
// 목록·경로·파라미터·호출자는 코드로 정적으로 뽑는다(LLM 없음, 토큰 0). 설명만 학습 종합에서 LLM이 채우고,
// TO-BE 대응은 코드 작성 태스크가 끝날 때 남긴 기록으로 채운다.
//
// 저장 위치
//   콘솔 .profiles/<AS-IS별>/archive.json       정적 추출 결과 (AS-IS를 설명하므로 AS-IS 기준)
//   콘솔 .profiles/<AS-IS별>/archive-desc.json  설명 (학습 승인 때 LLM 제안 반영, 화면에서 직접 고침)
//   TO-BE/.harness/archive-tobe.json             TO-BE 대응 (이관한 저장소마다 다름)
//
// 특정 프레임워크를 가정하지 않는다: XML 액션 매핑(path+class 속성), Spring 매핑 어노테이션, web.xml 서블릿,
// iBatis/MyBatis XML, 문자열 상수로 부르는 SQL id·RFC 이름, JS 함수 선언을 단서로 쓴다.
import fs from 'node:fs/promises';
import path from 'node:path';
import { SKIP_DIRS, profilePaths } from './analyze.mjs';

export const ARCHIVE_VERSION = 1;
const MAX_FILES = 40000, MAX_READ = 512 * 1024, MAX_CALLERS = 2000, CHAIN_DEPTH = 4;
const CODE_EXT = new Set(['.java', '.jsp', '.jspf', '.inc', '.tag', '.js', '.xml', '.html', '.htm']);
const posix = p => p.split(path.sep).join('/');
const isVendorJs = rel => /(\.min\.js$|jquery|bootstrap|lodash|moment|vendor|\/libs?\/|plugins?\/|external\/)/i.test(rel);
const isFragment = rel => /(^|\/)(include|includes|inc|common|layout|layouts|tiles|decorators?|fragment|frame)s?\//i.test(rel) || /(^|\/)_|[_-]inc\.|\.(jspf|inc)$/i.test(rel);

export const archivePaths = asis => {
  const P = profilePaths(asis);
  return { dir: P.dir, json: path.join(P.dir, 'archive.json'), desc: path.join(P.dir, 'archive-desc.json') };
};
export const archiveTobePath = tobe => path.join(tobe, '.harness', 'archive-tobe.json');

/* ---------- 파일 읽기 ---------- */
// 레거시는 EUC-KR(MS949) 파일이 흔하다: UTF-8 로 엄격히 읽어 보고 깨지면 EUC-KR
const utf8 = new TextDecoder('utf-8', { fatal: true });
let euckr = null;
function decode(buf) {
  try { return utf8.decode(buf); } catch { /* 레거시 인코딩 */ }
  try { return (euckr ||= new TextDecoder('euc-kr')).decode(buf); } catch { return buf.toString('latin1'); }
}

async function listFiles(root) {
  const out = [];
  async function go(dir) {
    if (out.length >= MAX_FILES) return;
    const ents = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of ents) {
      if (out.length >= MAX_FILES) return;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) await go(path.join(dir, e.name)); }
      else if (e.isFile() && CODE_EXT.has(path.extname(e.name).toLowerCase())) out.push(path.join(dir, e.name));
    }
  }
  await go(root);
  return out;
}

/** 줄 번호: 오프셋 → 1부터 */
function lineIndex(text) {
  const nl = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) nl.push(i + 1);
  return pos => { let lo = 0, hi = nl.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (nl[mid] <= pos) lo = mid; else hi = mid - 1; } return lo + 1; };
}

/** 주석을 같은 길이의 공백으로 (위치·줄 번호 유지). 문자열은 그대로 둔다 */
function maskComments(src, { html = false } = {}) {
  const a = src.split('');
  let i = 0; const n = src.length;
  const blank = (s, e) => { for (let k = s; k < e; k++) if (a[k] !== '\n') a[k] = ' '; };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const end = e < 0 ? n : e; blank(i, end); i = end; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; blank(i, end); i = end; continue; }
    if (html && c === '<' && src.startsWith('<!--', i)) { const e = src.indexOf('-->', i + 4); const end = e < 0 ? n : e + 3; blank(i, end); i = end; continue; }
    if (html && c === '<' && src.startsWith('<%--', i)) { const e = src.indexOf('--%>', i + 4); const end = e < 0 ? n : e + 4; blank(i, end); i = end; continue; }
    if (c === '"' || c === "'" || c === '`') {
      // 문자열: 닫는 따옴표까지 건너뜀 (줄바꿈에서 끊는다 — HTML 속성 안 따옴표가 섞여도 크게 어긋나지 않게)
      let k = i + 1;
      while (k < n && src[k] !== c && src[k] !== '\n') k += src[k] === '\\' ? 2 : 1;
      i = k + 1; continue;
    }
    i++;
  }
  return a.join('');
}

/** open 위치의 { 와 짝인 } 다음 위치 */
function matchBrace(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") { let k = i + 1; while (k < src.length && src[k] !== c && src[k] !== '\n') k += src[k] === '\\' ? 2 : 1; i = k; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i + 1;
  }
  return src.length;
}

const strings = body => [...body.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(m => ({ s: m[1], at: m.index }));
const uniq = a => [...new Set(a.filter(Boolean))];
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)].map(m => [m[1].toLowerCase(), m[3] ?? m[4]]));

/* ---------- Java ---------- */
const LAYER_RE = /(Service|Svc|Dao|DAO|Rfc|RFC|Manager|Mgr|Biz|Bo|Repository|Mapper|Facade|Proc|Executor|Helper|Client)(Impl)?$/;
const JAVA_KW = new Set(['if', 'for', 'while', 'switch', 'catch', 'synchronized', 'return', 'new', 'throw', 'else', 'try', 'do']);
function parseJava(rel, text) {
  const src = maskComments(text);
  const line = lineIndex(text);
  const pkg = src.match(/^\s*package\s+([\w.]+)\s*;/m)?.[1] || '';
  const cm = src.match(/\b(?:class|interface|enum)\s+(\w+)(?:\s*<[^>{]*>)?(?:\s+extends\s+([\w.]+))?/);
  if (!cm) return null;
  const name = cm[1];
  const cls = { rel, name, fqn: pkg ? `${pkg}.${name}` : name, ext: cm[2]?.split('.').pop() || null, fields: {}, methods: [], text, src, line,
    rfcish: /rfc|jco|\bsap\b|bapi/i.test(src) };
  // 필드·지역 변수 타입: Type name = … / Type name;
  for (const m of src.matchAll(/\b([A-Z]\w*)(?:<[^>;=(){}]*>)?(?:\[\])?\s+([a-z_]\w*)\s*(?:=|;)/g)) cls.fields[m[2]] ??= m[1];
  // 메서드: 수식어·반환형 이름(인자) [throws …] {
  const re = /(?:^|[;{}\n])\s*((?:@\w+(?:\([^)]*\))?\s*)*)((?:(?:public|protected|private|static|final|synchronized|abstract)\s+)*)([\w<>[\],.?\s]+?)\s+(\w+)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*(?:throws\s+[\w.,\s]+)?\{/g;
  for (const m of src.matchAll(re)) {
    const mname = m[4];
    if (JAVA_KW.has(mname) || JAVA_KW.has(m[3].trim())) continue;
    const open = m.index + m[0].lastIndexOf('{');
    const end = matchBrace(src, open);
    const nameAt = m.index + Math.max(0, m[0].search(new RegExp(`\\b${mname}\\s*\\(`)));
    cls.methods.push({ name: mname, annos: m[1] || '', params: m[5], start: open, end, line: line(nameAt), body: src.slice(open, end) });
  }
  return cls;
}

/* ---------- SQL (iBatis sqlMap / MyBatis mapper) ---------- */
function parseSqlXml(rel, text) {
  if (!/<(sqlMap|mapper)\b/.test(text)) return [];
  const line = lineIndex(text);
  const ns = text.match(/<(?:sqlMap|mapper)\b[^>]*\bnamespace\s*=\s*"([^"]*)"/)?.[1] || '';
  const out = [];
  for (const m of text.matchAll(/<(select|insert|update|delete|procedure|statement)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const a = attrs(m[2]);
    if (!a.id) continue;
    const body = m[3];
    const plain = body.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    // iBatis #name# / #name:VARCHAR# / $name$, MyBatis #{name} / ${name}
    const params = uniq([...plain.matchAll(/#([A-Za-z_][\w.]*)(?::\w+)*#|#\{\s*([A-Za-z_][\w.]*)|\$([A-Za-z_][\w.]*)\$|\$\{\s*([A-Za-z_][\w.]*)/g)].map(x => (x[1] || x[2] || x[3] || x[4]).split('.')[0]));
    out.push({
      key: ns ? `${ns}.${a.id}` : a.id, ns, id: a.id, kind: m[1], file: rel, line: line(m.index),
      paramType: a.parameterclass || a.parametertype || a.parametermap || '', resultType: a.resultclass || a.resulttype || a.resultmap || '',
      params, tables: sqlTables(plain), text: dedent(plain.replace(/<\/?(?:dynamic|isNotEmpty|isEmpty|isEqual|isNotEqual|isNotNull|isNull|iterate|if|where|set|trim|foreach|choose|when|otherwise)\b[^>]*>/gi, '')).slice(0, 6000),
    });
  }
  return out;
}
const SQL_STOP = new Set(['SELECT', 'WHERE', 'DUAL', 'SET', 'VALUES', 'AND', 'OR', 'ON', 'AS', 'LATERAL', 'TABLE', 'THE']);
function sqlTables(sql) {
  const s = sql.replace(/'[^']*'/g, "''");
  const t = [];
  for (const m of s.matchAll(/\b(?:JOIN|INTO|UPDATE|MERGE\s+INTO|DELETE\s+FROM)\s+([A-Za-z_][\w$.]*)/gi)) t.push(m[1]);
  // FROM a x, b y — WHERE·GROUP·ORDER·) 전까지 쉼표로 나눈 첫 단어
  for (const m of s.matchAll(/\bFROM\s+([\s\S]*?)(?=\bWHERE\b|\bGROUP\b|\bORDER\b|\bCONNECT\b|\bSTART\b|\bUNION\b|\bHAVING\b|\)|;|$)/gi)) {
    for (const part of m[1].split(',')) { const w = part.trim().split(/\s+/)[0]; if (w && /^[A-Za-z_][\w$.]*$/.test(w)) t.push(w); }
  }
  return uniq(t.map(x => x.toUpperCase()).filter(x => !SQL_STOP.has(x)));
}
function dedent(s) {
  const lines = s.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
  const ind = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^[ \t]*/)[0].length));
  return lines.map(l => l.slice(Number.isFinite(ind) ? ind : 0)).join('\n');
}

/* ---------- API 매핑 ---------- */
// XML: path 같은 속성("/…")과 class·type 속성(패키지 경로)을 함께 가진 요소 — 사내 프레임워크·Struts 1 등
function parseXmlMappings(rel, text) {
  const line = lineIndex(text);
  const out = [];
  const re = /<([\w:-]+)\b([^>]*?)(\/?)>/g;
  for (const m of text.matchAll(re)) {
    const a = attrs(m[2]);
    const p = a.path || a.url || a.uri || a.pattern || (a.name?.startsWith('/') ? a.name : '');
    const cls = a.class || a.type || a.classname || '';
    if (!p?.startsWith('/') || !/^[a-z_][\w]*(\.[\w$]+)+$/i.test(cls)) continue;
    let forward = a.forward || a.view || a.success || '';
    // Struts 1: <action …><forward name="success" path="/x.jsp"/></action>
    if (!m[3]) {
      const close = text.indexOf(`</${m[1]}>`, m.index);
      const inner = close > 0 ? text.slice(m.index + m[0].length, close) : '';
      const f = inner.match(/<forward\b[^>]*\bpath\s*=\s*"([^"]+)"/);
      if (!forward && f) forward = f[1];
    }
    out.push({ key: p, source: 'xml', mapping: { file: rel, line: line(m.index) }, cls, method: a.method || a.parameter || '', forward, type: (a.type && !a.type.includes('.') ? a.type : '') || (a.ajax === 'true' ? 'ajax' : ''), menuId: a.menuid || '' });
  }
  return out;
}
const MAPPING_ANNO = /@(Request|Get|Post|Put|Delete|Patch)Mapping\s*(?:\(\s*([^)]*)\))?/;
const annoPath = args => args ? (args.match(/(?:value|path)\s*=\s*\{?\s*"([^"]*)"/) || args.match(/^\s*\{?\s*"([^"]*)"/))?.[1] ?? '' : '';
function springMappings(cls) {
  const head = cls.src.slice(0, cls.src.search(/\b(class|interface)\s+\w+/));
  const base = annoPath(head.match(MAPPING_ANNO)?.[2]);
  if (!/@(Rest)?Controller\b/.test(head) && !base) return [];
  const out = [];
  for (const m of cls.methods) {
    const a = m.annos.match(MAPPING_ANNO);
    if (!a) continue;
    const p = ('/' + [base, annoPath(a[2])].join('/')).replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
    out.push({ key: p, source: 'spring', mapping: { file: cls.rel, line: m.line }, cls: cls.fqn, method: m.name, forward: '', type: /@RestController|@ResponseBody/.test(head + m.annos) ? 'ajax' : '', httpMethod: a[1] === 'Request' ? '' : a[1].toUpperCase(), menuId: '' });
  }
  return out;
}
function webXmlServlets(rel, text) {
  if (!/<web-app\b/.test(text)) return [];
  const line = lineIndex(text);
  const classes = {};
  for (const m of text.matchAll(/<servlet>([\s\S]*?)<\/servlet>/g)) {
    const n = m[1].match(/<servlet-name>\s*([^<]+?)\s*</)?.[1], c = m[1].match(/<servlet-class>\s*([^<]+?)\s*</)?.[1];
    if (n && c) classes[n] = c;
  }
  const out = [];
  for (const m of text.matchAll(/<servlet-mapping>([\s\S]*?)<\/servlet-mapping>/g)) {
    const n = m[1].match(/<servlet-name>\s*([^<]+?)\s*</)?.[1];
    for (const u of m[1].matchAll(/<url-pattern>\s*([^<]+?)\s*</g)) {
      if (u[1].includes('*') || !classes[n]) continue; // *.do 같은 프런트 서블릿은 개별 API가 아니다
      out.push({ key: u[1], source: 'servlet', mapping: { file: rel, line: line(m.index) }, cls: classes[n], method: '', forward: '', type: '', menuId: '' });
    }
  }
  return out;
}

/* ---------- JS 함수 ---------- */
// $.ajax({ success: function… }) 같은 콜백·이벤트 속성은 함수 목록에서 뺀다
const JS_CALLBACKS = new Set(['success', 'error', 'complete', 'beforeSend', 'done', 'fail', 'always', 'then', 'callback', 'onload', 'onclick', 'onchange', 'onsubmit', 'onerror', 'click', 'change', 'submit', 'keyup', 'keydown', 'blur', 'focus', 'select', 'load', 'ready', 'each', 'filter', 'map', 'sort']);
function parseJsFunctions(rel, text, html) {
  const src = maskComments(text, { html });
  const line = lineIndex(text);
  const out = [];
  const res = [
    /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/g,
    /(?:^|[\s;,{(])((?:[A-Za-z_$][\w$]*\.)*[A-Za-z_$][\w$]*)\s*=\s*function\s*\(([^)]*)\)\s*\{/g,
    /(?:^|[\s,{])([A-Za-z_$][\w$]*)\s*:\s*function\s*\(([^)]*)\)\s*\{/g,
  ];
  for (const re of res) for (const m of src.matchAll(re)) {
    const name = m[1].split('.').pop();
    if (JAVA_KW.has(name) || JS_CALLBACKS.has(name)) continue;
    const open = m.index + m[0].length - 1;
    const end = matchBrace(src, open);
    const body = src.slice(open, end);
    out.push({ name, file: rel, line: line(m.index + m[0].indexOf(m[1])), sig: `${name}(${m[2].replace(/\s+/g, ' ').trim()})`, start: open, end, body, norm: body.replace(/\s+/g, '') });
  }
  return out;
}

/* ---------- URL 참조 (JSP·JS 안의 "/…" 문자열) ---------- */
// '<%=ctx%>/pm/x.do?a=1' · CTX + '/pm/x.do' · "${ctx}/pm/x.do" → /pm/x.do (+ 쿼리 키)
function urlRefs(text) {
  const out = [];
  for (const m of text.matchAll(/(["'])((?:(?!\1)[^\n])*?)\1/g)) {
    const s = m[2];
    const u = s.match(/(\/[A-Za-z0-9_\-./]+)(\?[^#]*)?/);
    if (!u) continue;
    out.push({ at: m.index, end: m.index + m[0].length, path: u[1], query: uniq([...(u[2] || '').matchAll(/[?&]([A-Za-z_]\w*)=/g)].map(x => x[1])) });
  }
  return out;
}
/** 문자열 바로 뒤 , { a: …, b: … } 의 최상위 키 */
function objectKeysAfter(src, from) {
  const m = src.slice(from, from + 40).match(/^\s*,\s*\{/);
  if (!m) return [];
  const open = from + m[0].length - 1;
  const end = matchBrace(src, open);
  const body = src.slice(open + 1, end - 1);
  const keys = []; let depth = 0, tok = '';
  for (const c of body) {
    if ('{[('.includes(c)) depth++;
    else if ('}])'.includes(c)) depth--;
    if (depth === 0 && c === ',') { keys.push(tok); tok = ''; } else tok += c;
  }
  keys.push(tok);
  return uniq(keys.map(k => k.match(/^\s*["']?([A-Za-z_$][\w$]*)["']?\s*:/)?.[1]));
}
/** 그 위치를 감싼 함수 호출 이름: gfnAjax('/x.do' → gfnAjax */
function enclosingCall(src, at) {
  const before = src.slice(Math.max(0, at - 160), at);
  return before.match(/([A-Za-z_$][\w$.]*)\s*\(\s*(?:[\w$.[\]]+\s*\+\s*)?$/)?.[1]?.split('.').pop() || (/(?:href|action|src)\s*=\s*$/i.test(before) ? 'link' : /location(\.href)?\s*=\s*(?:[\w$.]+\s*\+\s*)?$/.test(before) ? 'location' : '');
}

/* ---------- 빌드 ---------- */
export async function buildArchive(asis, onProgress = () => {}) {
  const t0 = Date.now();
  const root = path.resolve(asis);
  const abs = await listFiles(root);
  onProgress(`파일 ${abs.length}개 읽는 중`);
  const files = [];
  for (const f of abs) {
    const st = await fs.stat(f).catch(() => null);
    if (!st || st.size > MAX_READ) continue;
    files.push({ rel: posix(path.relative(root, f)), ext: path.extname(f).toLowerCase(), text: decode(await fs.readFile(f)) });
  }
  const java = [], sqls = [], maps = [], jsDefs = [], web = [];
  for (const f of files) {
    if (f.ext === '.java') { const c = parseJava(f.rel, f.text); if (c) java.push(c); }
    else if (f.ext === '.xml') { sqls.push(...parseSqlXml(f.rel, f.text)); maps.push(...parseXmlMappings(f.rel, f.text), ...webXmlServlets(f.rel, f.text)); }
    else { web.push(f); if (f.ext === '.js' ? !isVendorJs(f.rel) : true) jsDefs.push(...parseJsFunctions(f.rel, f.text, f.ext !== '.js')); }
  }
  for (const c of java) maps.push(...springMappings(c));
  onProgress(`Java ${java.length} · SQL ${sqls.length} · 매핑 ${maps.length} · 화면/JS ${web.length}`);

  // 색인
  const classBy = new Map(); // 단순 이름·FQN → 클래스
  for (const c of java) { classBy.set(c.fqn, c); if (!classBy.has(c.name)) classBy.set(c.name, c); }
  const sqlBy = new Map(); const sqlById = new Map();
  for (const s of sqls) { sqlBy.set(s.key, s); sqlById.set(s.id, sqlById.has(s.id) ? null : s); }
  const findMethod = (cls, name) => {
    for (let c = cls, guard = 0; c && guard < 6; c = c.ext ? classBy.get(c.ext) : null, guard++) {
      const m = c.methods.find(x => x.name === name);
      if (m) return { cls: c, m };
    }
    return null;
  };

  // 메서드 하나의 직접 사실: SQL id·RFC 이름·파라미터·결과 키·호출하는 다른 메서드
  const factsCache = new Map();
  function facts(cls, m) {
    const k = `${cls.fqn}#${m.name}#${m.start}`;
    if (factsCache.has(k)) return factsCache.get(k);
    const f = { sql: [], rfc: [], params: [], puts: [], results: [], messages: [], errors: [], calls: [], tx: false, rfcDetail: [] };
    const rfcAt = [];
    for (const { s, at } of strings(m.body)) {
      const sq = sqlBy.get(s) || (s.includes('.') ? null : sqlById.get(s));
      if (sq) f.sql.push(sq.key);
      else if (isRfcName(s, m.body, at, cls.rfcish)) { f.rfc.push(s); rfcAt.push({ name: s, at }); }
    }
    rfcAt.forEach((r, i) => f.rfcDetail.push({ name: r.name, at: r.at, ...rfcCallParams(m.body, r, rfcAt[i - 1], rfcAt[i + 1]) }));
    for (const x of m.body.matchAll(/\.(?:get(?:String|Int|Integer|Long|Double|Float|BigDecimal|Boolean|Array|List|Values|Parameter(?:Values)?)?|getParam)\s*\(\s*"([a-z_][A-Za-z0-9_]*)"/g)) f.params.push(x[1]);
    for (const x of m.body.matchAll(/@RequestParam\s*\(\s*(?:value\s*=\s*|name\s*=\s*)?"(\w+)"/g)) f.params.push(x[1]);
    for (const x of m.body.matchAll(/@RequestParam(?:\([^)]*\))?\s+\w+(?:<[^>]*>)?\s+(\w+)/g)) f.params.push(x[1]);
    for (const x of m.params.matchAll(/@RequestParam(?:\s*\(\s*(?:value\s*=\s*|name\s*=\s*)?"(\w+)"[^)]*\))?\s+[\w<>]+\s+(\w+)/g)) f.params.push(x[1] || x[2]);
    for (const x of m.body.matchAll(/\.put\s*\(\s*"([a-z_]\w*)"/g)) f.puts.push(x[1]);
    for (const x of m.body.matchAll(/\.(?:setResult|setAttribute|addAttribute|addObject)\s*\(\s*"(\w+)"/g)) f.results.push(x[1]);
    for (const x of m.body.matchAll(/\.setMessage\s*\(\s*"([\w.]*\w)"\s*[,)]/g)) f.messages.push(x[1]);
    for (const x of m.body.matchAll(/new\s+\w*Exception\s*\(\s*"([\w.]*\w)"\s*[,)]/g)) f.errors.push(x[1]);
    f.tx = /startTransaction|commitTransaction|beginUnit|commitUnit|setAutoCommit\s*\(\s*false|getTransaction\(/.test(m.body) || /@Transactional/.test(m.annos);
    // 다른 객체의 메서드 호출: 변수 → 타입(필드·지역 변수)
    for (const x of m.body.matchAll(/\b([a-z_]\w*)\s*\.\s*([a-zA-Z_]\w*)\s*\(/g)) {
      const type = cls.fields[x[1]];
      const target = type && classBy.get(type);
      if (target && target !== cls) { const r = findMethod(target, x[2]); if (r) f.calls.push({ ...r, inherited: r.cls !== target }); }
    }
    for (const x of m.body.matchAll(/(?:^|[^.\w])(?:this\s*\.\s*)?([a-z_]\w*)\s*\(/g)) {
      if (JAVA_KW.has(x[1]) || x[1] === m.name) continue;
      const r = findMethod(cls, x[1]); if (r && r.m !== m) f.calls.push({ ...r, inherited: r.cls !== cls });
    }
    for (const k of ['sql', 'rfc', 'params', 'puts', 'results', 'messages', 'errors']) f[k] = uniq(f[k]);
    factsCache.set(k, f);
    return f;
  }
  const isAncestor = (c, child) => { for (let x = child, g = 0; x && g < 6; x = x.ext ? classBy.get(x.ext) : null, g++) if (x !== child && x === c) return true; return false; };
  /** 핸들러부터 호출 사슬을 따라가며 모은다 */
  function chain(cls, m) {
    let from = null;
    const seen = new Set(); const acc = { sql: [], rfc: [], params: [], puts: [], results: [], messages: [], errors: [], calls: [], tx: false, rfcAt: [] };
    const go = (c, mm, depth, inherited = false) => {
      const k = `${c.fqn}#${mm.name}#${mm.start}`;
      if (seen.has(k) || depth > CHAIN_DEPTH) return; seen.add(k);
      const f = facts(c, mm);
      for (const key of ['sql', 'rfc', 'params', 'puts', 'results', 'messages', 'errors']) acc[key].push(...f[key]);
      acc.tx ||= f.tx;
      // 화면에 보일 호출: 서비스·DAO·RFC 계층만 (상속한 공통 메서드·DataMap 같은 데이터 클래스는 따라가기만)
      if (depth > 0 && !inherited && LAYER_RE.test(c.name) && !isAncestor(c, from)) acc.calls.push({ cls: c.fqn, method: mm.name, file: c.rel, line: mm.line, depth });
      const prev = from; from = c;
      for (const r of f.calls) go(r.cls, r.m, depth + 1, inherited || r.inherited);
      from = prev;
    };
    go(cls, m, 0);
    for (const key of ['sql', 'rfc', 'params', 'puts', 'results', 'messages', 'errors']) acc[key] = uniq(acc[key]);
    // 결과는 핸들러 것만 (깊은 곳의 setAttribute 는 화면 결과가 아닐 수 있음)
    acc.results = facts(cls, m).results;
    return acc;
  }

  // RFC: 이름별로, 호출하는 메서드와 거기서 넘기는 파라미터
  const rfcMap = new Map();
  for (const c of java) for (const m of c.methods) {
    const f = facts(c, m);
    for (const d of f.rfcDetail) {
      const e = rfcMap.get(d.name) || { name: d.name, calls: [], apis: [], jsps: [] };
      e.calls.push({ cls: c.fqn, method: m.name, file: c.rel, line: c.line(m.start + d.at), imports: d.imports, structures: d.structures, tablesIn: d.tablesIn, tablesOut: d.tablesOut, exports: d.exports, exportStructures: d.exportStructures, common: d.common });
      rfcMap.set(d.name, e);
    }
  }
  // SQL: 부르는 메서드
  const sqlUse = new Map();
  for (const c of java) for (const m of c.methods) for (const key of facts(c, m).sql) {
    const a = sqlUse.get(key) || []; a.push({ cls: c.fqn, method: m.name, file: c.rel, line: m.line }); sqlUse.set(key, a);
  }

  // JSP 경로 해석: forward="/pm/wo/woList.jsp" → WebContent/pm/wo/woList.jsp (여러 개면 가장 짧은 것)
  const jspRels = web.filter(f => /\.(jsp|jspf|html?)$/.test(f.ext)).map(f => f.rel);
  const resolveView = v => {
    if (!v || /^redirect:/.test(v) || !/\.(jsp|jspf|html?)$/i.test(v.split('?')[0])) return null;
    const p = '/' + v.split('?')[0].replace(/^\/+/, '');
    const hits = jspRels.filter(r => ('/' + r).endsWith(p));
    return hits.sort((a, b) => a.length - b.length)[0] || null;
  };

  // API
  const apiMap = new Map();
  for (const mp of maps) {
    if (apiMap.has(mp.key)) continue; // 같은 경로가 둘이면 먼저 찾은 것
    const cls = classBy.get(mp.cls) || classBy.get(mp.cls.split('.').pop());
    let hm = null;
    if (cls) hm = (mp.method && findMethod(cls, mp.method)) || ['execute', 'doPost', 'doGet', 'service', 'process', 'handleRequest'].map(n => findMethod(cls, n)).find(Boolean) || null;
    const ch = hm ? chain(hm.cls, hm.m) : null;
    const redirect = /^redirect:/.test(mp.forward) ? mp.forward.replace(/^redirect:/, '') : '';
    apiMap.set(mp.key, {
      key: mp.key, source: mp.source, type: mp.type || (redirect ? 'redirect' : mp.forward ? 'forward' : ''), httpMethod: mp.httpMethod || '', menuId: mp.menuId,
      mapping: mp.mapping, handler: hm ? { cls: hm.cls.fqn, method: hm.m.name, file: hm.cls.rel, line: hm.m.line } : null,
      handlerMissing: hm ? '' : cls ? `메서드 ${mp.method || '(기본)'} 없음` : `클래스 ${mp.cls} 없음`,
      forward: mp.forward && !redirect ? mp.forward : '', view: resolveView(mp.forward), redirect,
      params: [], results: ch?.results || [], messages: ch?.messages || [], errors: ch?.errors || [],
      sqls: ch?.sql || [], rfcs: ch?.rfc || [], calls: ch?.calls || [], tx: !!ch?.tx,
      callers: [], _code: ch?.params || [], _puts: ch?.puts || [],
    });
  }
  // API 키 찾기: 정확히 같거나, 컨텍스트 경로가 앞에 붙은 것(/erp/pm/x.do)
  const apiKeys = [...apiMap.keys()].sort((a, b) => b.length - a.length);
  const findApi = p => apiMap.get(p) || (p.length > 3 ? apiMap.get(apiKeys.find(k => k.length > 2 && p.endsWith(k) && p[p.length - k.length - 1] !== undefined)) : undefined);

  // JS 함수 색인: 공통(.js·include 조각) 전부 + 화면 함수 중 2곳 이상에 같은 이름이 있는 것
  const byName = new Map();
  for (const d of jsDefs) { const a = byName.get(d.name) || []; a.push(d); byName.set(d.name, a); }
  const jsMap = new Map();
  for (const [name, defs] of byName) {
    const common = defs.some(d => d.file.endsWith('.js') || isFragment(d.file));
    const files = uniq(defs.map(d => d.file));
    if (!common && files.length < 2) continue;
    if (name.length < 3) continue;
    const bodies = uniq(defs.map(d => d.norm));
    jsMap.set(name, { name, scope: common ? 'common' : 'page', defs: defs.map(d => ({ file: d.file, line: d.line, sig: d.sig })), sameBody: defs.length > 1 && bodies.length === 1, variants: bodies.length, callers: [], apis: [], _defs: defs });
  }

  // 화면·JS 를 한 번 훑어: API 호출자, JS 함수 호출자, 화면별 폼 필드
  const jspInfo = {};
  for (const f of web) {
    const html = f.ext !== '.js';
    const src = maskComments(f.text, { html });
    const line = lineIndex(f.text);
    const defsHere = jsDefs.filter(d => d.file === f.rel);
    const fnAt = pos => defsHere.find(d => d.start <= pos && pos < d.end)?.name || '';
    const info = { apis: [], js: [], forms: [] };
    if (html) info.forms = uniq([...f.text.matchAll(/<(?:input|select|textarea)\b[^>]*\bname\s*=\s*["']([A-Za-z_][\w.]*)["']/gi)].map(x => x[1]));
    for (const r of urlRefs(src)) {
      const api = findApi(r.path);
      if (!api) continue;
      const via = enclosingCall(src, r.at);
      if (api.callers.length < MAX_CALLERS) api.callers.push({ file: f.rel, line: line(r.at), fn: fnAt(r.at), via, keys: uniq([...objectKeysAfter(src, r.end), ...r.query]), form: /submit/i.test(via) });
      info.apis.push(api.key);
      const fn = fnAt(r.at);
      if (fn && jsMap.has(fn)) jsMap.get(fn).apis.push(api.key);
    }
    for (const m of src.matchAll(/(?:^|[^\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
      const e = jsMap.get(m[1]);
      if (!e) continue;
      const pos = m.index + m[0].indexOf(m[1]);
      if (/function\s*$/.test(src.slice(Math.max(0, pos - 12), pos))) continue; // 선언
      if (e.callers.length < MAX_CALLERS) e.callers.push({ file: f.rel, line: line(pos), fn: fnAt(pos) });
      info.js.push(e.name);
    }
    info.apis = uniq(info.apis); info.js = uniq(info.js);
    if (info.apis.length || info.js.length || info.forms.length) jspInfo[f.rel] = info;
  }
  // 화면 자신을 보여 주는 API(forward)
  for (const a of apiMap.values()) if (a.view) { (jspInfo[a.view] ||= { apis: [], js: [], forms: [] }).screenOf = [...(jspInfo[a.view].screenOf || []), a.key]; }

  // 요청 파라미터: 코드에서 꺼내는 이름 + 호출 SQL 자리표시자 + 호출자가 보내는 키
  for (const a of apiMap.values()) {
    const sqlParams = uniq(a.sqls.flatMap(k => sqlBy.get(k)?.params || []));
    const sent = new Map(); // 이름 → 호출자 수
    for (const c of a.callers) for (const k of c.keys) sent.set(k, (sent.get(k) || 0) + 1);
    const formCallers = a.callers.filter(c => c.form);
    const names = uniq([...a._code, ...sqlParams, ...sent.keys()]).filter(n => !n.startsWith('_'));
    a.params = names.map(name => {
      const from = [];
      if (a._code.includes(name)) from.push('code');
      if (sqlParams.includes(name)) from.push('sql');
      if (sent.has(name)) from.push('caller');
      if (formCallers.some(c => jspInfo[c.file]?.forms.includes(name))) from.push('form');
      const serverSet = a._puts.includes(name) && !sent.has(name) && !a._code.includes(name);
      return { name, from: uniq(from), ...(serverSet && { serverSet: true }) };
    });
    // 폼 전송만 하는 화면이면 폼 필드 이름도 요청에 들어간다 (코드·SQL 에 없는 것은 참고로)
    a.formFields = uniq(formCallers.flatMap(c => jspInfo[c.file]?.forms || [])).filter(n => !names.includes(n));
    a.jsps = uniq([...a.callers.map(c => c.file), ...(a.view ? [a.view] : [])]);
    delete a._code; delete a._puts;
  }

  // 역방향 링크
  const sqlOut = sqls.map(s => {
    const usedBy = sqlUse.get(s.key) || [];
    const apis = [...apiMap.values()].filter(a => a.sqls.includes(s.key)).map(a => a.key);
    return { ...s, usedBy, apis, jsps: uniq(apis.flatMap(k => apiMap.get(k).jsps)) };
  });
  const rfcOut = [...rfcMap.values()].map(r => {
    const apis = [...apiMap.values()].filter(a => a.rfcs.includes(r.name)).map(a => a.key);
    return { ...r, apis, jsps: uniq(apis.flatMap(k => apiMap.get(k).jsps)) };
  });
  const jsOut = [...jsMap.values()].map(({ _defs, ...e }) => ({ ...e, apis: uniq(e.apis), jsps: uniq(e.callers.map(c => c.file).filter(f => !f.endsWith('.js'))) }));
  const apiOut = [...apiMap.values()];

  const archive = {
    version: ARCHIVE_VERSION, asis: root, builtAt: Date.now(), ms: Date.now() - t0,
    stats: { files: files.length, java: java.length, apis: apiOut.length, sqls: sqlOut.length, rfcs: rfcOut.length, js: jsOut.length, jsps: jspRels.length, truncated: abs.length >= MAX_FILES },
    apis: apiOut, sqls: sqlOut, rfcs: rfcOut, js: jsOut, jsp: jspInfo,
  };
  onProgress(`API ${apiOut.length} · SQL ${sqlOut.length} · RFC ${rfcOut.length} · JS 함수 ${jsOut.length} (${archive.ms}ms)`);
  return archive;
}

/** RFC 이름: Z_·Y_·BAPI_·RFC_ 로 시작하거나, call·execute·function 같은 호출의 인자로 넘기는 대문자 이름 (ZWEB_WONO 같은 필드명은 제외) */
function isRfcName(s, body, at, rfcish) {
  if (!/^[A-Z][A-Z0-9_]{3,}$/.test(s) || !s.includes('_')) return false;
  if (/^(BAPI|RFC)_/.test(s)) return true;
  if (!rfcish) return false;
  const callee = body.slice(Math.max(0, at - 60), at).match(/(\w+)\s*\(\s*$/)?.[1] || '';
  if (/call|execute|function|invoke|rfc|run/i.test(callee)) return /^[ZY]/.test(s);
  return /^(Z|Y)_/.test(s) && !/^set|^get|^put|^add|^out/i.test(callee);
}

/**
 * RFC 하나의 파라미터. 두 가지 모양을 본다
 * - JCo 직접: fn = createFunction("X"); fn.getImportParameterList().setValue(v, "I_A") … → 그 변수(fn)로 시작하는 식만
 * - 래퍼: new RfcParam().set("I_A", v)…; call("X", p).getTable("ET_B") → 앞 RFC 이름 ~ 이 문장 끝 사이
 */
function rfcCallParams(body, r, prev, next) {
  const before = body.slice(Math.max(0, r.at - 80), r.at);
  const v = before.match(/\b([a-zA-Z_]\w*)\s*=\s*[\w.]*?(?:create|get)\w*Function\w*\s*\(\s*$/i)?.[1]
    || before.match(/\b([a-zA-Z_]\w*)\s*=\s*[\w.]*?\.?getFunction\w*\s*\(\s*(?:\w+\s*,\s*)?$/i)?.[1];
  if (v) return jcoParams(body, v);
  // 변수 없이 바로 실행: execute(createFunction("BAPI_TRANSACTION_ROLLBACK")) — 파라미터 없음
  if (/(?:create|get)\w*Function\w*\s*\(\s*$/i.test(before)) return jcoParams('', '_');
  const from = prev ? body.indexOf(';', prev.at) + 1 || prev.at : 0;
  return rfcParams(body.slice(from, next ? next.at : body.length));
}
function jcoParams(body, v) {
  const r = { imports: [], structures: {}, tablesIn: [], tablesOut: [], exports: [], exportStructures: [], common: false };
  const V = v.replace(/\$/g, '\\$');
  const name = '"([A-Z][A-Z0-9_]*)"';
  for (const m of body.matchAll(new RegExp(`\\b${V}\\s*\\.\\s*getImportParameterList\\(\\)\\s*\\.\\s*set\\w*\\([^;]*?,\\s*${name}\\s*\\)`, 'g'))) r.imports.push(m[1]);
  for (const m of body.matchAll(new RegExp(`\\b${V}\\s*\\.\\s*getExportParameterList\\(\\)\\s*\\.\\s*(get\\w*)\\(\\s*${name}`, 'g'))) (/Structure/.test(m[1]) ? r.exportStructures : r.exports).push(m[2]);
  // 구조체: s = fn.getImportParameterList().getStructure("IS_X"); s.setValue(v, "F")
  for (const m of body.matchAll(new RegExp(`(?:\\b(\\w+)\\s*=\\s*)?\\b${V}\\s*\\.\\s*getImportParameterList\\(\\)\\s*\\.\\s*getStructure\\(\\s*${name}`, 'g'))) {
    const fields = r.structures[m[2]] ||= [];
    if (m[1]) for (const x of body.matchAll(new RegExp(`\\b${m[1]}\\s*\\.\\s*set\\w*\\([^;]*?,\\s*${name}\\s*\\)`, 'g'))) if (!fields.includes(x[1])) fields.push(x[1]);
  }
  // 테이블: t = fn.getTableParameterList().getTable("T") — 행을 넣으면(appendRow) 입력, 아니면 출력
  for (const m of body.matchAll(new RegExp(`(?:\\b(\\w+)\\s*=\\s*)?\\b${V}\\s*\\.\\s*getTableParameterList\\(\\)\\s*\\.\\s*getTable\\(\\s*${name}`, 'g'))) {
    const filled = m[1] && new RegExp(`\\b${m[1]}\\s*\\.\\s*(appendRow|insertRow|appendRows)\\b`).test(body);
    (filled ? r.tablesIn : r.tablesOut).push(m[2]);
  }
  for (const k of ['imports', 'tablesIn', 'tablesOut', 'exports', 'exportStructures']) r[k] = uniq(r[k]);
  return r;
}

/** RFC 를 부르는 메서드 본문에서 넘기는 값: 메서드 이름으로 종류를 가른다 (set/import → Import, structure → Structure, row/table → 입력 테이블, out/getTable → 출력 테이블, getString/export → Export) */
function rfcParams(body) {
  const r = { imports: [], structures: {}, tablesIn: [], tablesOut: [], exports: [], exportStructures: [], common: /\.setCommon\s*\(/.test(body) };
  for (const m of body.matchAll(/\.(\w+)\s*\(\s*"([A-Z][A-Z0-9_]*)"(?:\s*,\s*"([A-Z][A-Z0-9_]*)")?/g)) {
    const fn = m[1], name = m[2], field = m[3];
    if (/^(Z|Y|BAPI|RFC)_/.test(name) && !field && /call|execute|function|run/i.test(fn)) continue; // RFC 이름 자체
    if (/struct/i.test(fn) && /^(out|get)/i.test(fn)) r.exportStructures.push(name);
    else if (/struct/i.test(fn)) { const s = (r.structures[name] ||= []); if (field && !s.includes(field)) s.push(field); }
    else if (/^out|getTable|outTable/i.test(fn)) r.tablesOut.push(name);
    else if (/row|table/i.test(fn)) r.tablesIn.push(name);
    else if (/^get|export/i.test(fn)) r.exports.push(name);
    else if (/^set$|import|^setValue|^setParam|^param$|^in$|^put$/i.test(fn)) r.imports.push(name);
  }
  for (const k of ['imports', 'tablesIn', 'tablesOut', 'exports', 'exportStructures']) r[k] = uniq(r[k]);
  return r;
}

/* ---------- 저장·읽기 ---------- */
export async function saveArchive(asis, archive) {
  const P = archivePaths(asis);
  await fs.mkdir(P.dir, { recursive: true });
  await fs.writeFile(P.json, JSON.stringify(archive));
}
export async function loadArchive(asis) {
  const a = JSON.parse(await fs.readFile(archivePaths(asis).json, 'utf8').catch(() => 'null'));
  return a?.version === ARCHIVE_VERSION ? a : null;
}
export const readDesc = async asis => JSON.parse(await fs.readFile(archivePaths(asis).desc, 'utf8').catch(() => '{}')) || {};
export const readTobeMap = async tobe => tobe ? JSON.parse(await fs.readFile(archiveTobePath(tobe), 'utf8').catch(() => '{}')) || {} : {};

// 같은 파일을 여러 태스크가 고치므로 쓰기는 한 줄로 세운다
let writes = Promise.resolve();
function serial(fn) { const run = writes.then(fn); writes = run.catch(() => {}); return run; }
export const updateDesc = (asis, fn) => serial(async () => {
  const d = await readDesc(asis); const out = fn(d);
  await fs.mkdir(archivePaths(asis).dir, { recursive: true });
  await fs.writeFile(archivePaths(asis).desc, JSON.stringify(d, null, 2));
  return out;
});
export const updateTobeMap = (tobe, fn) => serial(async () => {
  const d = await readTobeMap(tobe); const out = fn(d);
  await fs.mkdir(path.dirname(archiveTobePath(tobe)), { recursive: true });
  await fs.writeFile(archiveTobePath(tobe), JSON.stringify(d, null, 2));
  return out;
});

/** 항목 키: api:/pm/x.do · sql:pm.workorder.selectWo · rfc:Z_PM_X · js:gfnAjax */
export const itemKey = (kind, id) => `${kind}:${id}`;
export function hasItem(archive, key) {
  const [kind, ...rest] = key.split(':'); const id = rest.join(':');
  if (kind === 'api') return archive.apis.some(a => a.key === id);
  if (kind === 'sql') return archive.sqls.some(s => s.key === id);
  if (kind === 'rfc') return archive.rfcs.some(r => r.name === id);
  if (kind === 'js') return archive.js.some(j => j.name === id);
  return false;
}

/* ---------- 태스크에 넣을 부분: 이 JSP 흐름에 걸린 항목만 ---------- */
export function relatedItems(archive, file) {
  const rel = posix(file).replace(/^\/+/, '');
  const info = archive.jsp[rel] || { apis: [], js: [] };
  const apis = uniq([...info.apis, ...(info.screenOf || [])]).map(k => archive.apis.find(a => a.key === k)).filter(Boolean);
  const sqlKeys = uniq(apis.flatMap(a => a.sqls)), rfcNames = uniq(apis.flatMap(a => a.rfcs));
  return {
    apis, sqls: archive.sqls.filter(s => sqlKeys.includes(s.key)), rfcs: archive.rfcs.filter(r => rfcNames.includes(r.name)),
    js: archive.js.filter(j => info.js.includes(j.name)), forms: info.forms || [],
  };
}

const MAX_INJECT = 14000;
/** 마크다운으로 (LLM 용). desc·tobe 는 덮어 붙인다 */
export function archiveMarkdown(archive, file, { desc = {}, tobe = {} } = {}) {
  const r = relatedItems(archive, file);
  if (!r.apis.length && !r.js.length) return { text: '', count: 0, reuse: 0 };
  const keys = [...r.apis.map(a => `api:${a.key}`), ...r.sqls.map(s => `sql:${s.key}`), ...r.rfcs.map(x => `rfc:${x.name}`), ...r.js.map(j => `js:${j.name}`)];
  const L = [];
  const note = key => [desc[key]?.desc && `설명: ${desc[key].desc}`, tobe[key]?.tobe && `**TO-BE 이미 있음 → 재사용**: ${tobe[key].tobe}${tobe[key].where ? ` (\`${tobe[key].where}\`)` : ''}`].filter(Boolean);
  const loc = (f, l) => `\`${f}\`:${l}`;
  L.push('이 화면이 쓰는 AS-IS 공통 항목 (콘솔이 소스에서 정적으로 뽑은 것. "TO-BE 이미 있음"이면 새로 만들지 말고 그것을 쓴다. 경로는 AS-IS 기준)');
  for (const a of r.apis) {
    L.push('', `### API \`${a.key}\`${a.type ? ` (${a.type})` : ''} — 화면 ${a.jsps.length}곳에서 사용`);
    for (const n of note(`api:${a.key}`)) L.push(`- ${n}`);
    L.push(`- 매핑 ${loc(a.mapping.file, a.mapping.line)}${a.handler ? ` → ${a.handler.cls.split('.').pop()}.${a.handler.method}() ${loc(a.handler.file, a.handler.line)}` : ` (${a.handlerMissing})`}`);
    if (a.view) L.push(`- 화면 \`${a.view}\``); else if (a.redirect) L.push(`- redirect ${a.redirect}`);
    if (a.params.length) L.push(`- Request: ${a.params.map(p => `${p.name}${p.serverSet ? '(서버가 채움)' : ''}`).join(', ')}`);
    if (a.results.length) L.push(`- Response 키: ${a.results.join(', ')}`);
    if (a.messages.length || a.errors.length) L.push(`- 메시지: ${[...a.messages, ...a.errors].join(', ')}`);
    if (a.sqls.length) L.push(`- SQL: ${a.sqls.join(', ')}`);
    if (a.rfcs.length) L.push(`- RFC: ${a.rfcs.join(', ')}`);
    if (a.tx) L.push('- 트랜잭션 있음');
  }
  for (const s of r.sqls) {
    L.push('', `### SQL \`${s.key}\` (${s.kind}) ${loc(s.file, s.line)}`);
    for (const n of note(`sql:${s.key}`)) L.push(`- ${n}`);
    L.push(`- 테이블 ${s.tables.join(', ') || '-'} · 파라미터 ${s.params.join(', ') || '-'} · 화면 ${s.jsps.length}곳`);
  }
  for (const x of r.rfcs) {
    L.push('', `### RFC \`${x.name}\` — 화면 ${x.jsps.length}곳`);
    for (const n of note(`rfc:${x.name}`)) L.push(`- ${n}`);
    for (const c of x.calls.slice(0, 3)) {
      const st = Object.entries(c.structures).map(([k, v]) => `${k}{${v.join(',')}}`).join(' ');
      L.push(`- ${c.cls.split('.').pop()}.${c.method}() ${loc(c.file, c.line)}: Import ${c.imports.join(',') || '-'}${st ? ` · Structure ${st}` : ''}${c.tablesIn.length ? ` · 입력 테이블 ${c.tablesIn.join(',')}` : ''} · 출력 ${[...c.tablesOut, ...c.exportStructures, ...c.exports].join(',') || '-'}`);
    }
  }
  for (const j of r.js) {
    L.push('', `### JS \`${j.sig || j.defs[0]?.sig || j.name}\` — ${j.scope === 'common' ? '공통' : '여러 화면에 같은 이름'} · 호출 ${j.callers.length}곳`);
    for (const n of note(`js:${j.name}`)) L.push(`- ${n}`);
    L.push(`- 정의 ${j.defs.slice(0, 3).map(d => loc(d.file, d.line)).join(', ')}${j.defs.length > 3 ? ` 외 ${j.defs.length - 3}곳` : ''}`);
  }
  let text = L.join('\n');
  if (text.length > MAX_INJECT) text = text.slice(0, MAX_INJECT) + '\n\n…(길어서 잘림 — 나머지는 콘솔 아카이브 화면 참고)';
  return { text, count: keys.length, reuse: keys.filter(k => tobe[k]).length };
}

/** 학습 종합: 이번 라운드 파일들이 쓰는 항목 중 2곳 이상에서 쓰이고 설명이 없는 것 */
export function descCandidates(archive, files, desc = {}, limit = 40) {
  const out = [];
  const add = (key, label, n) => { if (n >= 2 && !desc[key]?.desc && !out.some(o => o.key === key)) out.push({ key, label, n }); };
  for (const f of files) {
    const r = relatedItems(archive, f);
    for (const a of r.apis) add(`api:${a.key}`, `API ${a.key}${a.handler ? ` (${a.handler.cls.split('.').pop()}.${a.handler.method})` : ''}`, a.jsps.length);
    for (const s of r.sqls) add(`sql:${s.key}`, `SQL ${s.key} (${s.kind} ${s.tables.join(',')})`, s.jsps.length);
    for (const x of r.rfcs) add(`rfc:${x.name}`, `RFC ${x.name}`, x.jsps.length);
    for (const j of r.js) add(`js:${j.name}`, `JS ${j.defs[0]?.sig || j.name}`, j.jsps.length);
  }
  return out.sort((a, b) => b.n - a.n).slice(0, limit);
}

/** LLM 이 쓴 JSON 을 읽어 아는 키만 남긴다 */
export async function readJsonOut(file) {
  const raw = await fs.readFile(file, 'utf8').catch(() => null);
  if (raw == null) return { missing: true };
  try { return { data: JSON.parse(raw.replace(/^﻿/, '').replace(/^```(?:json)?\s*|\s*```\s*$/g, '')) }; } catch (e) { return { error: `JSON 형식 오류: ${e.message}` }; }
}
