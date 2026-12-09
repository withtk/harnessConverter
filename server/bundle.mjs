// BE 묶음 — Controller 소스에서 메서드 찾기, Swagger @Operation 에 API ID(operationId) 넣기.
// 정규식 + 괄호 짝 맞추기로 한다(자바 파서 없이). 못 찾으면 바꾸지 않고 이유를 돌려준다.
import crypto from 'node:crypto';

export const hashText = s => crypto.createHash('sha1').update(String(s)).digest('hex');

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 메서드 선언 줄의 시작 위치 (public|protected|private … name( ). 없으면 -1 */
function signatureAt(src, name) {
  const re = new RegExp(`^[ \\t]*(?:public|protected|private)\\b[^;=\\n{}]*\\b${escapeRe(name)}\\s*\\(`, 'm');
  const m = re.exec(src);
  return m ? m.index : -1;
}

/** 선언 줄 바로 위의 어노테이션 묶음 시작 위치. 위로 올라가며 괄호 짝을 맞춘다 (빈 줄·주석·다른 멤버에서 멈춤) */
function annotationStart(src, sigAt) {
  const lines = src.slice(0, sigAt).split('\n');
  let pos = sigAt - lines[lines.length - 1].length, open = 0;
  for (let i = lines.length - 2; i >= 0; i--) {
    const l = lines[i], t = l.trim();
    const bal = (l.match(/\)/g) || []).length - (l.match(/\(/g) || []).length;
    // 어노테이션 밖이면: @ 로 시작하는 줄이거나 여러 줄 어노테이션의 끝 줄(닫는 괄호가 더 많음)만 받는다
    if (open === 0 && !t.startsWith('@') && !(bal > 0 && /\)\s*$/.test(t))) break;
    open += bal;
    pos -= l.length + 1;
  }
  return pos;
}

/** pos 의 '(' 와 짝인 ')' 위치 (문자열 리터럴 안 괄호는 건너뜀) */
function closeParen(src, pos) {
  let depth = 0, q = null;
  for (let i = pos; i < src.length; i++) {
    const ch = src[i];
    if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return i;
  }
  return -1;
}

/** 메서드 본문 끝 '}' 위치 */
function closeBrace(src, from) {
  const open = src.indexOf('{', from);
  if (open < 0) return -1;
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
    if (ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) return -1; continue; }
    if (ch === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 1; if (i <= 0) return -1; continue; }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i;
  }
  return -1;
}

/** 어노테이션부터 본문 끝까지 메서드 소스. 없으면 '' */
export function extractMethod(src, name) {
  const sig = signatureAt(src, name);
  if (sig < 0) return '';
  const end = closeBrace(src, sig);
  return src.slice(annotationStart(src, sig), end < 0 ? undefined : end + 1).replace(/^\n+/, '');
}

/** @Operation 의 operationId 값 (없으면 '') */
export function readOperationId(src, name) {
  const m = extractMethod(src, name).match(/@Operation\s*\([^]*?\boperationId\s*=\s*"([^"]*)"/);
  return m ? m[1] : '';
}

const OPERATION_IMPORT = 'io.swagger.v3.oas.annotations.Operation';

/**
 * Controller 메서드의 @Operation(operationId = "id") 를 넣거나 바꾼다. id 가 비면 operationId 를 뺀다.
 * 반환: { src, changed, how } — how: 'updated' | 'added' | 'created' | 'removed' | 'same' | 'not-found'
 */
export function setOperationId(src, name, id) {
  const sig = signatureAt(src, name);
  if (sig < 0) return { src, changed: false, how: 'not-found' };
  const value = String(id || '').trim().replace(/["\\\n]/g, '');
  const annStart = annotationStart(src, sig);
  const region = src.slice(annStart, sig);
  const opRel = region.search(/@Operation\s*\(/);
  if (opRel >= 0) {
    const openAt = annStart + region.indexOf('(', opRel);
    const closeAt = closeParen(src, openAt);
    if (closeAt < 0) return { src, changed: false, how: 'not-found' };
    const inner = src.slice(openAt + 1, closeAt);
    let next;
    if (/\boperationId\s*=\s*"[^"]*"/.test(inner)) {
      next = value
        ? inner.replace(/\boperationId\s*=\s*"[^"]*"/, `operationId = "${value}"`)
        : inner.replace(/\boperationId\s*=\s*"[^"]*"\s*,?\s*/, '').replace(/,\s*$/, '');
    } else if (!value) return { src, changed: false, how: 'same' };
    else next = inner.trim() ? `operationId = "${value}", ${inner.replace(/^\s+/, '')}` : `operationId = "${value}"`;
    if (next === inner) return { src, changed: false, how: 'same' };
    return { src: src.slice(0, openAt + 1) + next + src.slice(closeAt), changed: true, how: value ? (/\boperationId\b/.test(inner) ? 'updated' : 'added') : 'removed' };
  }
  if (!value) return { src, changed: false, how: 'same' };
  // @Operation 이 없으면 선언 줄 위에 새로 붙이고 import 를 더한다
  const indent = src.slice(sig).match(/^[ \t]*/)[0];
  let out = `${src.slice(0, sig)}${indent}@Operation(operationId = "${value}")\n${src.slice(sig)}`;
  if (!new RegExp(`^import\\s+${escapeRe(OPERATION_IMPORT)}\\s*;`, 'm').test(out) && !/^import\s+io\.swagger\.v3\.oas\.annotations\.\*\s*;/m.test(out)) {
    const lastImport = [...out.matchAll(/^import\s+[^;]+;[^\n]*\n/gm)].at(-1);
    const pkg = out.match(/^package\s+[^;]+;[^\n]*\n/m);
    const at = lastImport ? lastImport.index + lastImport[0].length : pkg ? pkg.index + pkg[0].length : 0;
    out = `${out.slice(0, at)}${pkg && !lastImport ? '\n' : ''}import ${OPERATION_IMPORT};\n${out.slice(at)}`;
  }
  return { src: out, changed: true, how: 'created' };
}
