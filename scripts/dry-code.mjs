// 테스트 프리셋 공통 (LLM 없음): 코드 작성 BE·FE 단계 흉내. 실행 위치 = TO-BE
// - BE 프롬프트(인계 문서 쓸 경로가 들어 있음) → backend 가짜 Controller + 형식에 맞는 BE 인계 문서
// - FE 프롬프트(인계 문서 내용이 들어 있음) → frontend 가짜 화면 훅 + 인계 문서가 들어왔는지 출력
import fs from 'node:fs';
import path from 'node:path';

const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); console.log(`생성: ${p} (${s.length}자)`); };
const pascal = s => s.replace(/(^|[-_.\s]+)(\w)/g, (_, __, c) => c.toUpperCase());

/** 프롬프트에서 BE 인계 문서 쓸 경로 (기본 템플릿 "BE 인계 문서 쓰기: …" 또는 하네스가 붙인 "이 경로에 쓴다(…): …") */
const handoffTarget = prompt => (prompt.match(/^BE 인계 문서 쓰기: *(\S.*)$/m) || prompt.match(/^이 경로에 쓴다\([^)]*\): *(\S.*)$/m))?.[1].trim();

const isFe = prompt => /^BE 인계 문서\(읽기\):/m.test(prompt) || /^# BE 인계 문서 \(API/m.test(prompt);
/** 프롬프트 사본을 둘 폴더: FE 단계는 frontend/ (FE가 backend/ 를 건드리면 하네스가 경고하므로) */
export const dumpDir = prompt => (isFe(prompt) ? 'frontend' : 'backend');

/** 아카이브: 하네스가 붙인 "TO-BE 대응 기록" 안내가 있으면, 주입된 첫 API 를 가짜 TO-BE 대응으로 쓴다 */
export function dryArchive(prompt, file) {
  const out = prompt.match(/JSON 배열로 쓴다 \(없으면 \[\]\): *(\S.*)$/m)?.[1].trim();
  if (!out) return;
  const api = prompt.match(/^### API `([^`]+)`/m)?.[1];
  const name = path.basename(file).replace(/\.[^.]+$/, '');
  write(out, JSON.stringify(api ? [{ key: `api:${api}`, tobe: `GET /api/dry${api.replace(/\.\w+$/, '')} (테스트)`, where: `backend/src/main/java/dry/${name}/${pascal(name)}Controller.java` }] : [], null, 2));
}

/** 반환: 'be' | 'fe' | null (단계 표시가 없는 예전 프롬프트) */
export function dryCode(prompt, file) {
  dryArchive(prompt, file);
  const name = path.basename(file).replace(/\.[^.]+$/, '');
  const Name = pascal(name);
  const target = handoffTarget(prompt);
  const fe = isFe(prompt);
  if (target && !fe) {
    const ctrl = `backend/src/main/java/dry/${name}/${Name}Controller.java`;
    write(ctrl, `// TODO(migration) 테스트 프리셋이 만든 가짜 Controller — AS-IS: ${file}\npackage dry.${name};\n\npublic class ${Name}Controller {}\n`);
    write(target, `# BE 인계: ${file}
## 1. API
| # | 메서드 | TO-BE 경로 | 요청 DTO | 응답 DTO | AS-IS URL | SQL ID / RFC | 화면에서 쓰는 곳 |
|---|---|---|---|---|---|---|---|
| 1 | GET | /api/dry/${name} | - | - | (테스트) | (테스트) | 조회 |
- Controller 파일: \`${ctrl}\`
## 2. 타입
- (테스트 프리셋) DTO 없음
## 3. 화면 동작
- 초기화: (테스트) \`${file}\` 를 열면 바로 조회
## 4. 퍼블리싱 화면
- 대응 파일: 못 찾음 (테스트 프리셋)
## 5. TODO·미확인
- LLM 없이 만든 가짜 인계 문서
`);
    return 'be';
  }
  if (fe) {
    write(`frontend/src/pages/dry-${name}/model/use${Name}Page.ts`, `// TODO(migration) 테스트 프리셋이 만든 가짜 화면 훅 — AS-IS: ${file}\nexport const use${Name}Page = () => ({});\n`);
    const m = prompt.match(/# BE 인계: [^\n]*/);
    console.log(m ? `인계 문서 주입 확인: "${m[0]}"` : '인계 문서 없음');
    return 'fe';
  }
  return null;
}
