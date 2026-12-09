import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { storage } from '@/lib/storage';

/** 질문 팝업 크기. 오른쪽 아래에 붙어 있으므로 위·왼쪽 가장자리를 끌어 키운다. 이 브라우저에 기억한다 */
export const DEFAULT_SIZE = { w: 400, h: 600 };
const MIN = { w: 320, h: 320 };
const KEY = 'assistantSize';
/** 화면 가장자리·질문 버튼 자리를 남긴다 (.dock 의 right/bottom 20px + 버튼 48px + 간격) */
const MARGIN_X = 32;
const MARGIN_Y = 110;

type Size = { w: number; h: number };
export type Edge = 'top' | 'left' | 'corner';

const clamp = (s: Size): Size => ({
  w: Math.round(Math.max(MIN.w, Math.min(s.w, window.innerWidth - MARGIN_X))),
  h: Math.round(Math.max(MIN.h, Math.min(s.h, window.innerHeight - MARGIN_Y))),
});

export function usePanelSize() {
  const [size, setSize] = useState<Size>(() => {
    const s = storage.get<Size>(KEY, DEFAULT_SIZE);
    return Number.isFinite(s?.w) && Number.isFinite(s?.h) ? s : DEFAULT_SIZE;
  });
  const [resizing, setResizing] = useState(false);
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const startResize = useCallback((edge: Edge) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY, ...clamp(sizeRef.current) };
    setResizing(true);

    const move = (ev: PointerEvent) => {
      const next = clamp({
        w: edge === 'top' ? start.w : start.w + (start.x - ev.clientX),
        h: edge === 'left' ? start.h : start.h + (start.y - ev.clientY),
      });
      sizeRef.current = next;
      setSize(next);
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setResizing(false);
      storage.set(KEY, sizeRef.current);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }, []);

  const resetSize = useCallback(() => {
    setSize(DEFAULT_SIZE);
    storage.set(KEY, DEFAULT_SIZE);
  }, []);

  return { size, resizing, startResize, resetSize };
}
