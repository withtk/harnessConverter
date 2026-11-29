import { createRef } from 'react';

/**
 * 질문 팝업의 DOM. Mantine Modal 은 열려 있는 동안 모달 바깥의 휠 스크롤을 막으므로(react-remove-scroll),
 * theme.ts 에서 모든 Modal 의 shards 로 이 요소를 넘겨 설정 창 위에서도 팝업 대화가 스크롤되게 한다.
 */
export const assistantPanelRef = createRef<HTMLDivElement>();
