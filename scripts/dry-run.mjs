#!/usr/bin/env node
// "테스트 (하네스 없이 흐름 확인)" 프리셋: LLM 없이 stdin 프롬프트를 backend/<name>/<name>.txt 로 써서 실행 흐름만 확인한다.
// macOS·Linux·Windows 공통 (예전 /bin/sh 스크립트를 대신함)
// 사용: node scripts/dry-run.mjs <name> <file>   (실행 위치 = TO-BE, 프롬프트는 stdin)
import fs from 'node:fs/promises';
import path from 'node:path';
import { dryCode, dumpDir } from './dry-code.mjs';

const [name, file] = process.argv.slice(2);
if (!name) { console.error('사용: dry-run.mjs <name> <file>'); process.exit(2); }

let prompt = '';
for await (const c of process.stdin) prompt += c;

const rel = `${dumpDir(prompt)}/${name}/${name}.txt`; // FE 단계는 frontend/
await fs.mkdir(path.dirname(rel), { recursive: true });
await fs.writeFile(rel, `// TODO(migration) from ${file ?? ''}\n${prompt}`);
await new Promise(r => setTimeout(r, 1000));
console.log(`생성: ${rel}`);
dryCode(prompt, file ?? name); // BE 단계면 인계 문서, FE 단계면 가짜 화면 훅
