export interface CastleWorld {
  id: string;
  sky: [string, string];
  hill: string;
  /** 2 sọc đất của các làn đường. */
  ground: [string, string];
  castle: string;
  roof: string;
  monsters: string[];
  questions: number;
  /** Giây quái đi hết đường (mức vừa). */
  seconds: number;
  night: boolean;
}

export const CASTLE_WORLDS: CastleWorld[] = [
  { id: "meadow", sky: ["#38bdf8", "#e0f7ff"], hill: "#4ea85a", ground: ["#8fd06a", "#7fc45b"], castle: "#e2e8f0", roof: "#2563eb", monsters: ["#a855f7", "#f97316", "#0ea5e9"], questions: 6, seconds: 42, night: false },
  { id: "autumn", sky: ["#fb923c", "#fff1c9"], hill: "#b45309", ground: ["#e0a04a", "#d49140"], castle: "#fde8cf", roof: "#b91c1c", monsters: ["#0d9488", "#7c3aed", "#db2777"], questions: 7, seconds: 39, night: false },
  { id: "frost", sky: ["#60a5fa", "#f0f9ff"], hill: "#93b8dc", ground: ["#e6f2fc", "#d3e6f6"], castle: "#c7d2fe", roof: "#4338ca", monsters: ["#e11d48", "#ea580c", "#7c3aed"], questions: 8, seconds: 36, night: false },
  { id: "swamp", sky: ["#0f3d3e", "#86b88a"], hill: "#1f5d43", ground: ["#4d7a45", "#446e3d"], castle: "#a8a29e", roof: "#166534", monsters: ["#facc15", "#f472b6", "#38bdf8"], questions: 9, seconds: 33, night: true },
  { id: "shadow", sky: ["#0b0620", "#7c2d5c"], hill: "#2d1545", ground: ["#43305f", "#3a2954"], castle: "#94a3b8", roof: "#7e22ce", monsters: ["#f43f5e", "#a3e635", "#fb923c"], questions: 11, seconds: 30, night: true },
];
