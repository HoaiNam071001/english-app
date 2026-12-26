import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Hàm giữ nguyên tham chiếu nhưng luôn chạy bản mới nhất.
 * Khác `useEffectEvent`: đưa được cho đồ hoạ gọi lại sau (hẹn giờ, va chạm) và gọi được từ nút bấm.
 */
export const useEvent = <A extends unknown[], R>(fn: (...args: A) => R) => {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
};
