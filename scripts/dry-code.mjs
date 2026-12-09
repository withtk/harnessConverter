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

/** BE 묶음 폴더 (기본 템플릿 "코드 묶음 폴더: …" 또는 하네스가 붙인 안내 끝의 경로) */
const bundleTarget = prompt => (prompt.match(/^코드 묶음 폴더: *(\S.*)$/m) || prompt.match(/^# BE 묶음[^\n]*\n[^\n]*: *(\S+)\s*$/m))?.[1].trim();
const apisTarget = prompt => (prompt.match(/^API 목록 쓰기: *(\S.*)$/m) || prompt.match(/^# API 목록\n[^\n]*: *(\S+)\s*$/m))?.[1].trim();

function writeHandoff(target, file, name, ctrl) {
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
}

/** 반환: 'be' | 'fe' | null (단계 표시가 없는 예전 프롬프트) */
export function dryCode(prompt, file) {
  dryArchive(prompt, file);
  const name = path.basename(file).replace(/\.[^.]+$/, '');
  const Name = pascal(name);
  const target = handoffTarget(prompt);
  const fe = isFe(prompt);
  const bundle = bundleTarget(prompt);
  if (target && !fe && bundle) {
    // BE 묶음: TO-BE 와 같은 상대 경로로 묶음 폴더에. 공통 Mapper XML 은 TO-BE 에 있으면 그 완성본(수정)으로
    const base = `backend/src/main/java/dry/${name}`;
    const ctrl = `${base}/${Name}Controller.java`;
    write(path.join(bundle, ctrl), `package dry.${name};

import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.*;

// TODO(migration) 테스트 프리셋이 만든 가짜 Controller — AS-IS: ${file}
@RestController
public class ${Name}Controller {
    private final ${Name}Service service;

    public ${Name}Controller(${Name}Service service) { this.service = service; }

    @Operation(summary = "${name} 목록 조회")
    @GetMapping("/api/dry/${name}")
    public java.util.List<${Name}Row> select${Name}List(@ModelAttribute ${Name}Search req) {
        return service.list(req);
    }

    @PostMapping("/api/dry/${name}")
    public void save${Name}(@RequestBody ${Name}Row row) {
        service.save(row);
    }
}
`);
    write(path.join(bundle, `${base}/${Name}Service.java`), `package dry.${name};\n\n@org.springframework.stereotype.Service\npublic class ${Name}Service {\n    public java.util.List<${Name}Row> list(${Name}Search req) { return java.util.List.of(); }\n    public void save(${Name}Row row) {}\n}\n`);
    write(path.join(bundle, `${base}/dto/${Name}Search.java`), `package dry.${name};\n\npublic record ${Name}Search(String keyword) {}\n`);
    write(path.join(bundle, `${base}/dto/${Name}Row.java`), `package dry.${name};\n\npublic record ${Name}Row(String id, String name) {}\n`);
    const xml = 'backend/src/main/resources/mapper/dry/DryMapper.xml';
    const tobe = prompt.match(/^TO-BE 루트[^:]*: *(\S.*)$/m)?.[1].trim();
    const prev = tobe && fs.existsSync(path.join(tobe, xml)) ? fs.readFileSync(path.join(tobe, xml), 'utf8') : '<mapper namespace="dry">\n</mapper>\n';
    write(path.join(bundle, xml), prev.replace('</mapper>', `  <select id="select${Name}List">SELECT 1 FROM DUAL /* ${file} */</select>\n</mapper>`));
    const apis = apisTarget(prompt);
    if (apis) write(apis, JSON.stringify([
      { method: 'GET', path: `/api/dry/${name}`, summary: `${name} 목록 조회`, controller: ctrl, handler: `select${Name}List`, request: `${Name}Search`, response: `List<${Name}Row>`, asisUrl: '(테스트)', sql: `dry.select${Name}List`, files: [`${base}/${Name}Service.java`, xml, `${base}/dto/${Name}Search.java`, `${base}/dto/${Name}Row.java`] },
      { method: 'POST', path: `/api/dry/${name}`, summary: `${name} 저장`, controller: ctrl, handler: `save${Name}`, request: `${Name}Row`, response: 'void', asisUrl: '(테스트)', sql: '-', files: [`${base}/${Name}Service.java`, `${base}/dto/${Name}Row.java`] },
    ], null, 2));
    writeHandoff(target, file, name, ctrl);
    return 'be';
  }
  if (target && !fe) {
    const ctrl = `backend/src/main/java/dry/${name}/${Name}Controller.java`;
    write(ctrl, `// TODO(migration) 테스트 프리셋이 만든 가짜 Controller — AS-IS: ${file}\npackage dry.${name};\n\npublic class ${Name}Controller {}\n`);
    writeHandoff(target, file, name, ctrl);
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
