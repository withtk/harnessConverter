#!/usr/bin/env node
// 테스트 프리셋 (LLM 없음): 분석 흐름을 하네스 없이 확인한다.
// 사용: node dry-learn.mjs <role> <asis> <file> <notePath> <proposedPath> <summaryPath> <profilePath>   (프롬프트는 stdin)
//   role=file  → 노트(후공정 섹션 1~8, 전공정 1~9)를 notePath 에 쓴다
//   role=merge → 프로필 개정안(섹션 1~7, 전공정 1~8)과 라운드 요약(섹션 1~6)을 쓴다
//   role=analyze → AS-IS 분석 프로필(섹션 1~7, 전공정은 8. 진입점 파일까지)을 profilePath 에 쓴다
import fs from 'node:fs';
import path from 'node:path';

const [role, asis, file, notePath, proposedPath, summaryPath, profilePath] = process.argv.slice(2);
const prompt = fs.readFileSync(0, 'utf8');
const SKIP = new Set(['node_modules', '.git', 'target', 'build', 'dist']);
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(path.relative(asis, p).split(path.sep).join('/'));
  }
  return out;
}
const all = walk(asis);
const pick = re => all.filter(f => re.test(f));
const jsps = pick(/\.jsp$/).filter(f => !/(^|\/)(common|include|inc|layout)s?\//.test(f)), code = pick(/\.(java|xml)$/);
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); console.log(`생성: ${p} (${s.length}자)`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// TO-BE 설계안 예시: 매퍼에서 첫 <select id> 를 골라 API 목록·DTO·SQL 형식을 채운다 (구조만 맞춘 가짜 값)
const mapper = (() => {
  for (const f of pick(/\.xml$/)) {
    const x = fs.readFileSync(path.join(asis, f), 'utf8');
    const m = /<select\b[^>]*\bid\s*=\s*"([^"]+)"/.exec(x);
    if (m) return { file: f, ns: /namespace\s*=\s*"([^"]+)"/.exec(x)?.[1], id: m[1], line: x.slice(0, m.index).split('\n').length };
  }
  return null;
})();
const sqlId = mapper ? (mapper.ns ? `${mapper.ns}.${mapper.id}` : mapper.id) : '';
const sqlLine = mapper ? `- SQL: \`${sqlId}\` — \`${mapper.file}:${mapper.line}\` (테스트)\n` : '';
const tobeSection = (n, file, extra = '') => `## ${n}. TO-BE 설계안
- API 목록:

| # | HTTP | 경로 | 기능 | 요청 DTO | 응답 DTO | AS-IS 출처 |${extra ? ' 계약 |' : ''}
|---|---|---|---|---|---|---|${extra ? '---|' : ''}
| 1 | GET | /api/test | 목록 조회 (테스트) | \`TestSearchReq\` | \`TestRow\` | \`${file}\`${sqlId ? ` · \`${sqlId}\`` : ''} |${extra ? ' 같음 |' : ''}
| 2 | POST | /api/test | 저장 (테스트) | \`TestSaveReq\` | - | \`${file}\` |${extra ? ' 같음 |' : ''}

- DTO:
  - \`TestSearchReq\`

| 필드 | 타입 | 필수 | 설명(AS-IS 이름) |
|---|---|---|---|
| keyword | String | N | 검색어 (테스트) |
| page | int | N | 페이지 |

  - \`TestRow\`

| 필드 | 타입 | 필수 | 설명(AS-IS 이름) |
|---|---|---|---|
| id | String | Y | 키 (테스트) |
| name | String | N | 이름 |

  - \`TestSaveReq\`

| 필드 | 타입 | 필수 | 설명(AS-IS 이름) |
|---|---|---|---|
| name | String | Y | 이름 (테스트) |
`;

await sleep(600);
// 전공정(Vert.x) 노트는 .profiles/전공정/<이름>/notes/ 아래 — 섹션 1~9
const pre = /[\\/]notes[\\/]/.test(notePath || '');
// 전공정 프로필(분석·개정안)은 8. 진입점 파일이 더 있다 — 하네스가 이 목록으로 파일 목록을 만든다
const preProfile = /[\\/]전공정[\\/]/.test(profilePath || proposedPath || '');
const entrySection = () => `## 8. 진입점 파일\n${pick(/\.java$/).filter(f => /\.(get|post|route|consumer)\s*\(/.test(fs.readFileSync(path.join(asis, f), 'utf8'))).map(f => `- \`${f}\` — 테스트`).join('\n') || '- 없음'}\n`;
if (role === 'file' && pre) {
  const ref = code.slice(0, 3);
  write(notePath, `# 분석 노트: ${file}
## 1. 요약
- (테스트 프리셋) \`${file}\` 소스. 진입점·도메인은 LLM 없이 만든 가짜 값
## 2. 진입점
| # | 방식 | 경로·주소 | 핸들러 | 앞에 걸린 핸들러 | 권한 |
|---|---|---|---|---|---|
| 1 | HTTP | GET /api/test (테스트) | - | - | - |
## 3. 요청·응답 계약
- (테스트) 없음
## 4. 호출 사슬
- \`${file}\` → ${ref.map(f => `\`${f}\``).join(' → ')}
## 5. 비동기·스레드
- (테스트) 따라가지 않음
## 6. 데이터·트랜잭션
${sqlLine}- SQL: (테스트) ${ref.filter(f => f.endsWith('.xml')).map(f => `\`${f}\``).join(', ') || '없음'}
${tobeSection(7, file, true)}## 8. 프로필과 다른 점·새로 알게 된 것
- (테스트) 기반 클래스 후보 \`${ref[0] ?? file}\`
## 9. 미확인
- 테스트 프리셋이라 실제로 따라가지 않음
`);
} else if (role === 'file') {
  const ref = code.slice(0, 3);
  write(notePath, `# 분석 노트: ${file}
## 1. 요약
- (테스트 프리셋) \`${file}\` 화면. 업무 도메인·유형은 LLM 없이 만든 가짜 값
## 2. include 구성
| include 파일 | 종류 | 이 화면에 주는 것 |
|---|---|---|
| 없음(테스트) | - | - |
## 3. 서버 호출 목록
| # | 트리거 | URL·방식 | 보내는 값 | 받은 값의 쓰임 | 호출 전 검증 | 성공 후 동작 |
|---|---|---|---|---|---|---|
| 1 | 초기 조회 | (테스트) | - | - | - | - |
## 4. 호출 사슬
- \`${file}\` → ${ref.map(f => `\`${f}\``).join(' → ')}
## 5. 데이터
${sqlLine}- SQL: (테스트) ${ref.filter(f => f.endsWith('.xml')).map(f => `\`${f}\``).join(', ') || '없음'}
${tobeSection(6, file)}## 7. 프로필과 다른 점·새로 알게 된 것
- (테스트) 공통 함수 후보 \`${ref[0] ?? file}\`
## 8. 미확인
- 테스트 프리셋이라 실제로 따라가지 않음
`);
} else if (role === 'analyze') {
  const cite = [...new Set([...code.slice(0, 3), ...jsps.slice(0, 2)])].map(f => `\`${f}\``);
  write(profilePath, `# AS-IS 프레임워크 프로필
## 1. 프레임워크 식별
- 사내 프레임워크(추정, 테스트 프리셋) · 확신도 낮음 · 근거 ${cite.join(', ')}
## 2. 구조와 호출 흐름
- JSP → Controller → Service → DAO → SQL (테스트)
## 3. 의존성 찾는 법
1. JSP에서 \`.do\` URL을 grep (테스트)
## 4. AS-IS → TO-BE 대응표
| AS-IS | TO-BE | 메모 |
|---|---|---|
| BaseController | RestController | 테스트 |
## 5. 공통 처리
- 없음(테스트)
## 6. 추적 예시
- ${cite.slice(0, 3).join(' → ')}
## 7. 주의·미확인
- 테스트 프리셋으로 만든 프로필 (라운드 0)
${preProfile ? entrySection() : ''}`);
} else if (role === 'merge') {
  const base = profilePath && fs.existsSync(profilePath) ? fs.readFileSync(profilePath, 'utf8') : '';
  const notes = [...prompt.matchAll(/\(대상: ([^)]+)\)/g)].map(m => m[1]);
  const cite = [...new Set([...code.slice(0, 3), ...jsps.slice(0, 2)])].map(f => `\`${f}\``);
  const stamp = new Date().toISOString().slice(0, 19);
  const proposed = base && /^##\s*7\./m.test(base)
    ? base.replace(/(^##\s*7\.[^\n]*\n)/m, `$1- (테스트 ${stamp}) 이번 라운드 노트 ${notes.length}개에서 확인: ${notes.map(n => `\`${n}\``).join(', ')}\n`)
    : `# AS-IS 프레임워크 프로필
## 1. 프레임워크 식별
- 사내 프레임워크(추정, 테스트 프리셋) · 근거 ${cite.join(', ')}
## 2. 구조와 호출 흐름
- JSP → Controller → Service → DAO → SQL (테스트)
## 3. 의존성 찾는 법
1. JSP에서 URL을 grep (테스트)
## 4. AS-IS → TO-BE 대응표
| AS-IS | TO-BE | 메모 |
|---|---|---|
| Controller | RestController | 테스트 |
## 5. 공통 처리
- 없음(테스트)
## 6. 추적 예시
- ${cite.slice(0, 3).join(' → ')}
## 7. 주의·미확인
- (테스트 ${stamp}) 이번 라운드 노트 ${notes.length}개
${preProfile ? entrySection() : ''}`;
  write(proposedPath, proposed);
  // 아카이브 설명 요청이 붙어 있으면 앞의 항목 두 개에 가짜 설명
  const descOut = prompt.match(/JSON 객체로 쓴다: *(\S.*)$/m)?.[1].trim();
  if (descOut) {
    const keys = [...prompt.matchAll(/^- ((?:api|sql|rfc|js):\S+)  \(/gm)].map(m => m[1]).slice(0, 2);
    write(descOut, JSON.stringify(Object.fromEntries(keys.map(k => [k, { desc: `(테스트 ${stamp}) ${k} 설명` }])), null, 2));
  }
  const learned = new Set(notes);
  const next = jsps.filter(j => !learned.has(j)).slice(0, 3);
  write(summaryPath, `# 학습 라운드 요약
## 1. 대상
${notes.map(n => `- \`${n}\` — 목록(테스트)`).join('\n') || '- 없음'}
## 2. 새로 알게 된 것
- (테스트) 근거 ${cite.slice(0, 2).join(', ')}
## 3. 프로필 변경
| 섹션 | 변경 | 내용 | 근거 |
|---|---|---|---|
| 7 | 추가 | 테스트 라운드 기록 | ${notes.map(n => `\`${n}\``).join(', ')} |
## 4. 규칙 문서 제안
- 없음
## 5. 다음 라운드 추천
- 아직 학습하지 않은 화면: ${next.map(n => `\`${n}\``).join(', ') || '없음'}
## 6. 미확인·충돌
- 없음
`);
} else {
  console.error(`알 수 없는 role: ${role}`);
  process.exit(2);
}
