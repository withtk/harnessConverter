// 브라우저 저장소 (사생활 보호 모드 등에서 막혀도 화면은 동작해야 함)
const PREFIX = 'jspharness.';

export const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v == null ? fallback : (JSON.parse(v) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* 저장 실패는 무시 */
    }
  },
};
