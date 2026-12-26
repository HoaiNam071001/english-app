import { RefObject, useEffect, useEffectEvent, useState } from "react";
import { prefersCalm } from "../canvas";
import { Engine3D } from "./base";

/**
 * Vòng đời của một trò 3D trong React: tạo khi mở, tạm dừng theo `paused`, dọn khi đóng.
 * Trả về true nếu trình duyệt không có WebGL.
 */
export const useEngine3D = <T extends Engine3D>(
  hostRef: RefObject<HTMLDivElement | null>,
  engineRef: RefObject<T | null>,
  create: (container: HTMLElement, calm: boolean) => T,
  onReady: (engine: T) => void,
  paused: boolean,
) => {
  const [failed, setFailed] = useState(false);
  const make = useEffectEvent(create);
  const ready = useEffectEvent(onReady);
  const fail = useEffectEvent(() => setFailed(true));

  useEffect(() => {
    let engine: T;
    try {
      engine = make(hostRef.current!, prefersCalm());
    } catch (error) {
      console.error("WebGL unavailable", error);
      fail();
      return;
    }
    engineRef.current = engine;
    ready(engine);
    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [hostRef, engineRef]);

  useEffect(() => engineRef.current?.setPaused(paused), [paused, engineRef]);

  return failed;
};
