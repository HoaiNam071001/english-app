import { useState } from "react";
import { pop } from "../meta";

const PIECES = 60;

const makePieces = () =>
  Array.from({ length: PIECES }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    width: 7 + Math.random() * 6,
    height: 10 + Math.random() * 8,
    borderRadius: i % 3 === 0 ? "9999px" : "2px",
    backgroundColor: pop(i).hex,
    "--fall": `${2 + Math.random() * 1.6}s`,
    "--delay": `${Math.random() * 0.8}s`,
    "--drift": `${Math.random() * 160 - 80}px`,
    "--spin": `${360 + Math.random() * 720}deg`,
  }));

/** Pháo giấy rơi 1 lần khi làm tốt (tự ẩn nếu máy bật giảm chuyển động). */
export const Confetti = () => {
  const [pieces] = useState(makePieces);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((style, i) => (
        <span key={i} className="confetti-piece absolute top-0" style={style} />
      ))}
    </div>
  );
};
