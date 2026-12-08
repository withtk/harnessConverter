#!/usr/bin/env node
// 테스트 프리셋 (LLM 없음): 학습·이관 흐름을 하네스 없이 확인한다.
// 사용: node dry-learn.mjs <role> <asis> <file> <notePath> <proposedPath> <summaryPath> <profilePath>   (프롬프트는 stdin)
//   role=file  → 노트(섹션 1~8)를 notePath 에 쓴다
//   role=merge → 프로필 개정안(섹션 1~7)과 라운드 요약(섹션 1~6)을 쓴다
//   role=analyze → AS-IS 분석 프로필(섹션 1~7)을 profilePath 에 쓴다
//   그 밖(migrate) → 프롬프트를 TO-BE/backend/<이름>.txt (FE 단계는 frontend/) 로 저장 + 분석 노트가 들어왔는지 출력
//                    + BE 단계면 가짜 Controller·인계 문서, FE 단계면 가짜 화면 훅 (dry-code.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { dryCode, dumpDir } from './dry-code.mjs';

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

await sleep(600);
if (role === 'file') {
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
- SQL: (테스트) ${ref.filter(f => f.endsWith('.xml')).map(f => `\`${f}\``).join(', ') || '없음'}
## 6. TO-BE 설계안
- API 목록: | GET | /api/test | - | - | \`${file}\` |
## 7. 프로필과 다른 점·새로 알게 된 것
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
`);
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
`;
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
  const name = path.basename(file).replace(/\.[^.]+$/, '');
  write(path.join(dumpDir(prompt), name + '.txt'), `// TODO(migration) from ${file}\n${prompt}`);
  const m = prompt.match(/# (?:분석|학습) 노트: [^\n]*/);
  console.log(m ? `분석 노트 주입 확인: "${m[0]}"` : '분석 노트 없음');
  dryCode(prompt, file);
}
