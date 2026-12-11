import { KIND_NOTES_DIR } from '@/api/types';
import { useConfigStore } from '../config/configStore';

/** 문서 팝업으로 여는 것: 분석 노트는 콘솔 .profiles/<종류>/<AS-IS 폴더 이름>/<노트 폴더>/<파일 경로>/note-rN.md
    (노트 폴더: 후공정 screens, 전공정 notes), AS-IS 원문은 읽기 전용 */
export const noteDoc = (rel: string, round: string) => {
  const kind = useConfigStore.getState().cfg.kind || 'post';
  return { root: 'analysis' as const, path: `${KIND_NOTES_DIR[kind]}/${rel}/note-${round}.md`, title: `분석 노트 ${round.toUpperCase()}: ${rel}` };
};
export const asisDoc = (rel: string) => ({ root: 'asis' as const, path: rel, title: `AS-IS: ${rel}` });
