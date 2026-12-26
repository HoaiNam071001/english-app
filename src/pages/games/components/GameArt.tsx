import { ReactNode } from "react";
import { pop } from "../meta";
import { GameId } from "../types";

const W = "#fff";
const soft = { fill: W, opacity: 0.35 };

const Letter = ({ x, y, children, color = W, size = 18 }: { x: number; y: number; children: string; color?: string; size?: number }) => (
  <text x={x} y={y} fill={color} fontSize={size} fontWeight="800" textAnchor="middle" dominantBaseline="central">
    {children}
  </text>
);

const balloon = (x: number, y: number, i: number, s = 1) => (
  <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 24 q-5 8 0 14 t0 12" fill="none" stroke={W} strokeWidth="2" />
    <ellipse rx="19" ry="23" fill={pop(i).hex} stroke={W} strokeWidth="2.5" />
    <ellipse cx="-7" cy="-9" rx="4" ry="7" fill={W} opacity="0.7" transform="rotate(25 -7 -9)" />
  </g>
);

const tile = (x: number, y: number, i: number, text: string, size = 28) => (
  <g key={`${x}-${y}`}>
    <rect x={x} y={y} width={size} height={size} rx="7" fill={W} stroke={pop(i).hex} strokeWidth="3" />
    <Letter x={x + size / 2} y={y + size / 2 + 1} color="#1e293b" size={size * 0.6}>
      {text}
    </Letter>
  </g>
);

/** Hình minh hoạ nhỏ cho từng trò trên thẻ chọn game (viewBox 200 × 100). */
const ART: Record<GameId, ReactNode> = {
  space: (
    <>
      {[20, 52, 96, 150, 182, 120].map((x, i) => (
        <circle key={x} cx={x} cy={[20, 60, 14, 30, 72, 84][i]} r={1.5 + (i % 3)} fill={W} />
      ))}
      <circle cx="160" cy="30" r="17" fill="#fbbf24" />
      <ellipse cx="160" cy="30" rx="29" ry="6" fill="none" stroke={W} strokeWidth="3" transform="rotate(-18 160 30)" />
      <g transform="translate(88 54) rotate(52)">
        <path d="M0 -36 C16 -18 15 6 11 20 H-11 C-15 6 -16 -18 0 -36Z" fill={W} />
        <path d="M-12 4 L-26 24 L-10 19Z M12 4 L26 24 L10 19Z" fill="#f97316" />
        <circle cy="-8" r="6.5" fill="#0ea5e9" />
        <path d="M-7 21 L0 44 L7 21Z" fill="#fde047" />
      </g>
    </>
  ),
  island: (
    <>
      <circle cx="34" cy="26" r="13" fill="#fff7b0" />
      <path d="M-300 78 H0 Q50 56 100 74 T200 70 H500 V110 H-300Z" fill="#166534" />
      <path d="M150 74 Q146 48 154 30" stroke="#92400e" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M154 30 Q132 16 120 34 Q138 26 154 30 Q176 12 190 32 Q172 26 154 30 Q150 8 134 8 Q150 16 154 30" fill="#86efac" />
      <g transform="translate(76 52)">
        <path d="M-16 -12 L-15 -32 L-3 -20 M16 -12 L15 -32 L3 -20" fill="#ea580c" />
        <circle r="19" fill="#f97316" />
        <ellipse cx="4" cy="7" rx="12" ry="8" fill="#fff7ed" />
        <circle cx="-3" cy="-3" r="2.6" fill="#1c1917" />
        <circle cx="9" cy="-3" r="2.6" fill="#1c1917" />
      </g>
      <circle cx="116" cy="50" r="8" fill="#fde047" stroke="#d97706" strokeWidth="2.5" />
    </>
  ),
  penalty: (
    <>
      <path d="M-300 74 H500 V110 H-300Z" fill="#14532d" opacity="0.55" />
      <g stroke={W} strokeWidth="1.4" opacity="0.7">
        {[52, 68, 84, 100, 116, 132, 148].map((x) => (
          <path key={x} d={`M${x} 16 V74`} />
        ))}
        {[28, 42, 56].map((y) => (
          <path key={y} d={`M38 ${y} H162`} />
        ))}
      </g>
      <path d="M36 76 V14 H164 V76" fill="none" stroke={W} strokeWidth="6" strokeLinejoin="round" />
      <g transform="translate(76 48) rotate(-24)">
        <path d="M-12 -14 L-24 -28 M12 -14 L24 -28" stroke="#f59e0b" strokeWidth="7" strokeLinecap="round" />
        <rect x="-13" y="-17" width="26" height="30" rx="10" fill="#f59e0b" />
        <circle cy="-25" r="9" fill="#fcd9b6" />
        <circle cx="-25" cy="-30" r="5.5" fill={W} />
        <circle cx="25" cy="-30" r="5.5" fill={W} />
      </g>
      <g transform="translate(138 34)">
        <path d="M-6 8 L-34 56 L10 10Z" fill="#fde047" opacity="0.7" />
        <circle r="13" fill={W} />
        <path d="M0 -6 L6 -1 L4 6 H-4 L-6 -1Z M-11 -7 L-6 -11 M11 -7 L6 -11 M0 13 V9" fill="#111827" stroke="#111827" strokeWidth="2" />
      </g>
    </>
  ),
  ufo: (
    <>
      {[16, 48, 92, 120, 176, 190].map((x, i) => (
        <circle key={x} cx={x} cy={[18, 40, 12, 30, 16, 52][i]} r={1.4 + (i % 3) * 0.7} fill={W} />
      ))}
      <path d="M-300 88 H0 Q50 74 100 86 T200 82 H500 V110 H-300Z" fill="#052e2b" opacity="0.6" />
      <path d="M58 50 L34 92 H98 L74 50Z" fill="#fde047" opacity="0.4" />
      <path d="M50 38 a17 17 0 0 1 34 0Z" fill="#cffafe" />
      <circle cx="67" cy="32" r="6.5" fill="#84cc16" />
      <ellipse cx="67" cy="43" rx="38" ry="11" fill="#cbd5e1" />
      {[40, 54, 67, 80, 94].map((x, i) => (
        <circle key={x} cx={x} cy={i % 4 ? 46 : 43} r="3.2" fill={pop(i).hex} />
      ))}
      <g fill="none" stroke="#fb7185" strokeWidth="3.5">
        <circle cx="146" cy="50" r="21" />
        <path d="M146 20 V38 M146 62 V80 M116 50 H134 M158 50 H176" strokeLinecap="round" />
      </g>
      <circle cx="146" cy="50" r="3.5" fill="#fb7185" />
    </>
  ),
  tower: (
    <>
      <ellipse cx="34" cy="28" rx="19" ry="8" {...soft} />
      <ellipse cx="172" cy="60" rx="20" ry="8" {...soft} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${[100, 103, 98, 101][i]} ${80 - i * 15})`}>
          <path d="M-32 0 L0 11 L32 0 V-12 L0 -1 L-32 -12Z" fill={pop(i).hex} />
          <path d="M0 11 L32 0 V-12 L0 -1Z" fill="#000" opacity="0.16" />
          <path d="M-32 -12 L0 -23 L32 -12 L0 -1Z" fill={pop(i).hex} />
          <path d="M-32 -12 L0 -23 L32 -12 L0 -1Z" fill={W} opacity="0.45" />
        </g>
      ))}
      <g transform="translate(142 22)">
        <path d="M-26 0 L0 9 L26 0 V-10 L0 -1 L-26 -10Z" fill="#fb923c" />
        <path d="M-26 -10 L0 -19 L26 -10 L0 -1Z" fill="#fed7aa" />
      </g>
      <path d="M176 22 h14 m-6 -6 l7 6 l-7 6" fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  snake: (
    <>
      <path d="M22 78 H64 Q78 78 78 64 V44 Q78 30 92 30 H112" fill="none" stroke="#4ade80" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 78 H64 Q78 78 78 64 V44 Q78 30 92 30 H112" fill="none" stroke="#bbf7d0" strokeWidth="6" strokeDasharray="5 11" strokeLinecap="round" />
      <circle cx="114" cy="30" r="15" fill="#22c55e" />
      <circle cx="119" cy="23" r="4.8" fill={W} />
      <circle cx="119" cy="37" r="4.8" fill={W} />
      <circle cx="121" cy="23" r="2.4" fill="#0f172a" />
      <circle cx="121" cy="37" r="2.4" fill="#0f172a" />
      <path d="M129 30 h9 l4 -3 m-4 3 l4 3" stroke="#ef4444" strokeWidth="2.5" fill="none" />
      {tile(152, 16, 3, "W")}
      {tile(114, 60, 0, "O")}
      {tile(152, 60, 2, "D")}
    </>
  ),
  miner: (
    <>
      <path d="M-300 34 H500 V110 H-300Z" fill="#451a03" opacity="0.6" />
      <rect x="78" y="16" width="44" height="15" rx="5" fill="#dc2626" />
      <circle cx="87" cy="33" r="5" fill="#1e293b" />
      <circle cx="113" cy="33" r="5" fill="#1e293b" />
      <path d="M100 26 L134 62" stroke={W} strokeWidth="3" />
      <path d="M128 72 Q124 58 134 61 Q147 60 141 74" fill="none" stroke={W} strokeWidth="4" strokeLinecap="round" />
      <path d="M126 82 l6 -12 l14 -1 l8 11 l-5 13 h-16Z" fill="#facc15" />
      <path d="M126 82 l6 -12 l14 -1 l-6 12Z" fill="#fef9c3" />
      <path d="M24 74 l8 -13 l18 1 l7 14 l-9 14 h-17Z" fill="#facc15" />
      <path d="M24 74 l8 -13 l18 1 l-9 14Z" fill="#fef9c3" />
      <path d="M78 74 l6 -8 h12 l6 8 l-12 14Z" fill="#22d3ee" />
      <path d="M84 66 h12 l-6 22Z" fill="#cffafe" />
      <circle cx="180" cy="66" r="10" fill="#9ca3af" />
    </>
  ),
  castle: (
    <>
      <path d="M-300 82 H0 Q100 70 200 82 H500 V110 H-300Z" fill="#166534" />
      <path d="M26 86 V42 H34 V48 H42 V42 H50 V48 H58 V42 H66 V48 H74 V42 H82 V86Z" fill="#f1f5f9" />
      <rect x="43" y="22" width="22" height="26" fill="#f1f5f9" />
      <path d="M38 24 L54 4 L70 24Z" fill="#2563eb" />
      <path d="M45 86 V70 a9 9 0 0 1 18 0 V86Z" fill="#7c4a1e" />
      <rect x="76" y="50" width="24" height="10" rx="4" fill="#1e293b" />
      <circle cx="114" cy="50" r="5.5" fill="#0f172a" stroke="#fde047" strokeWidth="2.5" />
      <g transform="translate(156 86)">
        <path d="M-25 0 C-30 -28 -14 -36 0 -36 C14 -36 30 -28 25 0Z" fill="#a855f7" />
        <path d="M-15 -30 L-21 -44 L-6 -35 M15 -30 L21 -44 L6 -35" fill="#fef3c7" />
        <circle cx="-9" cy="-20" r="5.5" fill={W} />
        <circle cx="8" cy="-20" r="5.5" fill={W} />
        <circle cx="-11" cy="-19" r="2.6" fill="#0f172a" />
        <circle cx="6" cy="-19" r="2.6" fill="#0f172a" />
        <path d="M-8 -9 a7 6 0 0 0 14 0Z" fill="#0f172a" />
      </g>
      <rect x="132" y="12" width="48" height="24" rx="9" fill={W} />
      <path d="M150 34 l6 9 l6 -9Z" fill={W} />
      <circle cx="146" cy="24" r="3" fill="#475569" />
      <circle cx="156" cy="24" r="3" fill="#475569" />
      <circle cx="166" cy="24" r="3" fill="#475569" />
    </>
  ),
  match: (
    <>
      {[16, 42, 68].map((y, i) => (
        <g key={y}>
          <rect x="24" y={y} width="50" height="18" rx="7" fill={W} />
          <rect x="126" y={y} width="50" height="18" rx="7" fill={W} />
          <circle cx="36" cy={y + 9} r="4.5" fill={pop(i).hex} />
          <circle cx="164" cy={y + 9} r="4.5" fill={pop([1, 0, 2][i]).hex} />
        </g>
      ))}
      <path d="M74 25 C100 25 100 51 126 51 M74 51 C100 51 100 25 126 25 M74 77 H126" fill="none" stroke={W} strokeWidth="3.5" strokeDasharray="6 4" />
    </>
  ),
  balloon: <>{[34, 78, 122, 166].map((x, i) => balloon(x, [44, 30, 50, 34][i], i))}</>,
  memory: (
    <>
      {[30, 68, 106, 144].map((x, i) => (
        <g key={x} transform={`rotate(${[-8, 4, -4, 8][i]} ${x + 14} 50)`}>
          <rect x={x} y="28" width="30" height="44" rx="7" fill={i % 2 ? W : "#312e81"} stroke={W} strokeWidth="3" />
          <Letter x={x + 15} y={51} color={i % 2 ? "#db2777" : W} size={i % 2 ? 22 : 14}>
            {i % 2 ? "♥" : "?"}
          </Letter>
        </g>
      ))}
    </>
  ),
  hangman: (
    <>
      <path d="M58 54 Q54 78 60 100" stroke="#bbf7d0" strokeWidth="5" fill="none" />
      {Array.from({ length: 6 }, (_, i) => (
        <ellipse key={i} cx="58" cy="24" rx="10" ry="16" fill={pop(i).hex} stroke={W} strokeWidth="1.5" transform={`rotate(${i * 60} 58 46)`} />
      ))}
      <circle cx="58" cy="46" r="12" fill="#fde047" />
      {["A", "_", "C"].map((c, i) => tile(100 + i * 32, 36, i, c === "_" ? "?" : c, 27))}
    </>
  ),
  wordsearch: (
    <>
      <rect x="56" y="6" width="88" height="88" rx="12" fill={W} />
      <rect x="62" y="36" width="76" height="24" rx="12" fill="#f472b6" />
      <rect x="112" y="11" width="24" height="78" rx="12" fill="#38bdf8" opacity="0.75" />
      {[..."KPAQWORDTEYL"].map((c, i) => (
        <Letter key={i} x={74 + (i % 4) * 17} y={24 + Math.floor(i / 4) * 25} color="#1e293b" size={15}>
          {c}
        </Letter>
      ))}
    </>
  ),
  sentence: (
    <>
      {[
        ["I", 24, 20, 22],
        ["love", 54, 20, 52],
        ["new", 114, 20, 46],
        ["words", 62, 56, 68],
      ].map(([text, x, y, w], i) => (
        <g key={text}>
          <rect x={x} y={y} width={w} height="26" rx="9" fill={W} stroke={pop(i).hex} strokeWidth="3.5" />
          <Letter x={Number(x) + Number(w) / 2} y={Number(y) + 14} color="#1e293b" size={15}>
            {String(text)}
          </Letter>
        </g>
      ))}
    </>
  ),
  quiz: (
    <>
      <rect x="54" y="8" width="92" height="24" rx="9" {...soft} />
      <Letter x={100} y={21}>?</Letter>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={i % 2 ? 104 : 34} y={i > 1 ? 68 : 42} width="62" height="20" rx="7" fill={pop(i).hex} stroke={W} strokeWidth="2.5" />
      ))}
    </>
  ),
  truefalse: (
    <>
      <circle cx="66" cy="50" r="30" fill="#e11d48" stroke={W} strokeWidth="4" />
      <path d="M55 39 L77 61 M77 39 L55 61" stroke={W} strokeWidth="7" strokeLinecap="round" />
      <circle cx="134" cy="50" r="30" fill="#065f46" stroke={W} strokeWidth="4" />
      <path d="M120 51 L130 61 L149 40" fill="none" stroke={W} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  fill: (
    <>
      <rect x="24" y="20" width="152" height="60" rx="12" fill={W} />
      <path d="M38 38 H104 M38 60 H66 M140 60 H160" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
      <rect x="76" y="49" width="54" height="21" rx="7" fill="#f472b6" stroke="#9d174d" strokeWidth="2.5" strokeDasharray="5 3" />
    </>
  ),
  scramble: (
    <>
      {[..."OWRD"].map((c, i) => (
        <g key={c} transform={`rotate(${[-12, 8, -6, 13][i]} ${46 + i * 36} 50)`}>
          {tile(30 + i * 36, [30, 38, 28, 40][i], i, c, 32)}
        </g>
      ))}
    </>
  ),
  listen: (
    <>
      {[18, 38, 58, 142, 162, 182].map((x, i) => {
        const h = [20, 44, 62, 62, 44, 20][i];
        return <rect key={x} x={x - 5} y={50 - h / 2} width="10" height={h} rx="5" fill={W} opacity="0.8" />;
      })}
      <path d="M78 56 V48 a22 22 0 0 1 44 0 V56" fill="none" stroke={W} strokeWidth="6" />
      <rect x="71" y="50" width="14" height="25" rx="6" fill="#fde047" />
      <rect x="115" y="50" width="14" height="25" rx="6" fill="#fde047" />
    </>
  ),
  challenge: (
    <>
      <circle cx="100" cy="54" r="34" fill={W} />
      <circle cx="100" cy="54" r="26" fill="#fee2e2" />
      <path d="M100 54 V28 A26 26 0 0 1 125 60Z" fill="#dc2626" />
      <rect x="93" y="8" width="14" height="11" rx="3" fill={W} />
      <path d="M40 22 L26 50 H38 L30 76 L56 42 H43 L52 22Z M168 26 L156 50 H166 L160 72 L182 44 H171 L178 26Z" fill="#fde047" />
    </>
  ),
};

export const GameArt = ({ id, className }: { id: GameId; className?: string }) => (
  <svg viewBox="0 0 200 100" aria-hidden="true" overflow="visible" className={className}>
    {ART[id]}
  </svg>
);
