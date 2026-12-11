/** 문서 팝업으로 여는 것: 분석 노트는 콘솔 .profiles/<AS-IS 폴더 이름>/screens/<파일 경로>/note-rN.md, AS-IS 원문은 읽기 전용 */
export const noteDoc = (rel: string, round: string) => ({ root: 'analysis' as const, path: `screens/${rel}/note-${round}.md`, title: `분석 노트 ${round.toUpperCase()}: ${rel}` });
export const asisDoc = (rel: string) => ({ root: 'asis' as const, path: rel, title: `AS-IS: ${rel}` });
