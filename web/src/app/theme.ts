import { createTheme } from '@mantine/core';
import { assistantPanelRef } from '@/features/assistant/panelRef';

export const theme = createTheme({
  primaryColor: 'blue',
  // 다크 모드 바탕을 회색 대신 남색 계열로. 0(밝은 글자) → 9(가장 어두운 바탕)
  colors: {
    dark: ['#c9d1e3', '#aab4cc', '#8d99b6', '#6b789a', '#4a587a', '#36436a', '#28335a', '#1d2747', '#161f3a', '#10172d'],
  },
  fontFamily: '-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  defaultRadius: 'md',
  // 버튼·체크박스·탭·세그먼트 등 Mantine 의 클릭 요소에 손가락 커서 (기본값은 화살표)
  cursorType: 'pointer',
  fontSizes: { sm: '13px' },
  components: {
    InputWrapper: { styles: { label: { fontSize: 12, fontWeight: 400, color: 'var(--mantine-color-dimmed)', marginBottom: 3 } } },
    Input: { defaultProps: { size: 'sm' } },
    Button: { defaultProps: { size: 'sm' } },
    Tooltip: { defaultProps: { zIndex: 1000 } },
    // 모달이 열려 있어도 오른쪽 아래 질문 팝업은 스크롤되게
    Modal: { defaultProps: { removeScrollProps: { shards: [assistantPanelRef] } } },
  },
});
