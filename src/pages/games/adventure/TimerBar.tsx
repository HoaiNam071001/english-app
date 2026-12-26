import { CSSProperties } from "react";

/** Thanh đếm giờ chạy bằng CSS; đổi `key` để chạy lại từ đầu. */
export const TimerBar = ({
  seconds,
  paused,
  onEnd,
}: {
  seconds: number;
  paused: boolean;
  onEnd: () => void;
}) => (
  <div aria-hidden="true" className="h-3 w-full overflow-hidden rounded-full bg-black/40">
    <div
      data-paused={paused}
      onAnimationEnd={onEnd}
      style={{ "--time": `${seconds}s` } as CSSProperties}
      className="game-timer h-full origin-left rounded-full bg-linear-to-r from-amber-400 to-lime-300"
    />
  </div>
);
