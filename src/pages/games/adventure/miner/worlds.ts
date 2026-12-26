export interface MinerWorld {
  id: string;
  sky: [string, string];
  /** 3 lớp đất từ trên xuống. */
  soil: [string, string, string];
  /** Màu chính / màu sáng của cục quặng mang đáp án. */
  ore: [string, string];
  questions: number;
  rocks: number;
  gems: number;
  /** Tốc độ lắc của móc (rad / giây). */
  swing: number;
  /** Quặng trôi ngang. */
  drift: number;
  seconds: number;
}

export const MINER_WORLDS: MinerWorld[] = [
  { id: "gold", sky: ["#7dd3fc", "#fef3c7"], soil: ["#a16207", "#7c4a1e", "#4a2c14"], ore: ["#eab308", "#fef08a"], questions: 5, rocks: 1, gems: 2, swing: 1.3, drift: 0, seconds: 34 },
  { id: "copper", sky: ["#fb7185", "#fed7aa"], soil: ["#9a3412", "#7c2d12", "#431407"], ore: ["#fb923c", "#ffedd5"], questions: 6, rocks: 2, gems: 2, swing: 1.5, drift: 0, seconds: 32 },
  { id: "crystal", sky: ["#818cf8", "#e0e7ff"], soil: ["#4338ca", "#312e81", "#1e1b4b"], ore: ["#22d3ee", "#cffafe"], questions: 7, rocks: 3, gems: 3, swing: 1.7, drift: 14, seconds: 30 },
  { id: "jade", sky: ["#34d399", "#ecfccb"], soil: ["#166534", "#14532d", "#052e16"], ore: ["#a3e635", "#f7fee7"], questions: 8, rocks: 4, gems: 3, swing: 1.9, drift: 24, seconds: 28 },
  { id: "magma", sky: ["#1e1b4b", "#dc2626"], soil: ["#57202b", "#3b1220", "#1c0710"], ore: ["#f97316", "#fef08a"], questions: 9, rocks: 5, gems: 4, swing: 2.1, drift: 34, seconds: 26 },
];
