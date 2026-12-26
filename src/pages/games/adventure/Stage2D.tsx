import { ReactNode, RefObject } from "react";

/** Khung trò 2D: đề bài nằm trên, sân chơi canvas chiếm phần còn lại nên không bao giờ bị đề che. */
export const Stage2D = ({
  canvas,
  background,
  hud,
  onTap,
  children,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
  background: string;
  hud: ReactNode;
  onTap?: () => void;
  children?: ReactNode;
}) => (
  <div
    style={{ backgroundColor: background }}
    className="absolute inset-0 flex touch-none select-none flex-col overflow-hidden text-white"
  >
    <div className="relative z-10 flex min-h-36 shrink-0 flex-col items-center justify-center">{hud}</div>
    <div className="relative min-h-0 flex-1" onPointerDown={onTap}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      {children}
    </div>
  </div>
);
