import { create } from 'zustand';

/** BE 묶음 확인 팝업: 어느 JSP의 묶음을 보는지 */
interface BundleState {
  file: string | null;
  open: (file: string) => void;
  close: () => void;
}

export const useBundleStore = create<BundleState>()(set => ({
  file: null,
  open: file => set({ file }),
  close: () => set({ file: null }),
}));

export const openBundle = (file: string) => useBundleStore.getState().open(file);
