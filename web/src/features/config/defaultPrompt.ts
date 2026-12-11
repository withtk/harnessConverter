// 종류별 입력: 프롬프트 3개 + 컨텍스트·규칙. 기본 프롬프트 = docs/migration/prompts/<종류>/*.md 를 그대로 읽어 넣는다 (사본을 두지 않음)
// 전공정(Vert.x)과 후공정(JSP)은 프롬프트가 따로다: 분석 단위·노트 섹션·추적 방법이 다르다
import type { AsisKind } from '@/api/types';
import preAnalyze from '@docs/migration/prompts/전공정/analyze.md?raw';
import preLearnFile from '@docs/migration/prompts/전공정/learn-file.md?raw';
import preLearnMerge from '@docs/migration/prompts/전공정/learn-merge.md?raw';
import postAnalyze from '@docs/migration/prompts/후공정/analyze.md?raw';
import postLearnFile from '@docs/migration/prompts/후공정/learn-file.md?raw';
import postLearnMerge from '@docs/migration/prompts/후공정/learn-merge.md?raw';

export interface KindPrompts {
  /** 전체 구조 분석(프로필 작성) */
  analyze: string;
  /** 파일별 분석 노트 */
  learnFile: string;
  /** 종합(프로필 개정안 + 분석 요약) */
  learnMerge: string;
  /** 기본 컨텍스트(프로젝트 배경) → {{context}} */
  context: string;
  /** 덧붙일 규칙 → {{rules}} (docs/migration/rules/공통·<종류> 뒤에) */
  rules: string;
}

export const DEFAULT_PROMPTS: Record<AsisKind, KindPrompts> = {
  pre: { analyze: preAnalyze.trimEnd(), learnFile: preLearnFile.trimEnd(), learnMerge: preLearnMerge.trimEnd(), context: '', rules: '' },
  post: { analyze: postAnalyze.trimEnd(), learnFile: postLearnFile.trimEnd(), learnMerge: postLearnMerge.trimEnd(), context: '', rules: '' },
};

export const defaultPrompts = (): Record<AsisKind, KindPrompts> => ({ pre: { ...DEFAULT_PROMPTS.pre }, post: { ...DEFAULT_PROMPTS.post } });
