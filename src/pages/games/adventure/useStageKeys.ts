import { useEffect, useEffectEvent } from "react";
import { isPlainKey } from "../utils";

/** Bắt phím cho sân chơi khi đang chạy; `handler` trả về true nếu đã xử lý phím đó. */
export const useStageKeys = (active: boolean, handler: (key: string, e: KeyboardEvent) => boolean) => {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // Enter / Space trên nút đang chọn bằng Tab thì để nút tự xử lý
    const onButton = (e.key === "Enter" || e.key === " ") && (e.target as HTMLElement).closest?.("button:focus-visible");
    if (!active || !isPlainKey(e) || onButton) return;
    if (handler(e.key.toLowerCase(), e)) e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
};
