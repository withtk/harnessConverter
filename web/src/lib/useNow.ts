import { useEffect, useState } from 'react';

/** enabled 인 동안 interval 마다 현재 시각으로 다시 그린다 */
export function useNow(enabled: boolean, interval = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const h = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(h);
  }, [enabled, interval]);
  return now;
}
