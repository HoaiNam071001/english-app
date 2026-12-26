export interface UfoWorld {
  id: string;
  sky: string;
  horizon: string;
  ground: string;
  hill: string;
  ufo: string;
  questions: number;
  /** Giây từ lúc UFO xuất hiện tới lúc nó áp sát. */
  seconds: number;
  /** Độ lượn của UFO. */
  sway: number;
}

export const UFO_WORLDS: UfoWorld[] = [
  { id: "farm", sky: "#0c1445", horizon: "#4f5fb8", ground: "#1f6b3a", hill: "#17522d", ufo: "#94a3b8", questions: 5, seconds: 20, sway: 0.7 },
  { id: "desert", sky: "#2b1055", horizon: "#e8825a", ground: "#b8733a", hill: "#8f5228", ufo: "#38bdf8", questions: 6, seconds: 18, sway: 1 },
  { id: "arctic", sky: "#041e42", horizon: "#3fb8af", ground: "#c5dcec", hill: "#8fb4cf", ufo: "#a78bfa", questions: 7, seconds: 16, sway: 1.3 },
  { id: "jungle", sky: "#021a1a", horizon: "#1f7a5c", ground: "#12492f", hill: "#0c3521", ufo: "#f472b6", questions: 8, seconds: 14, sway: 1.6 },
  { id: "mars", sky: "#1a0505", horizon: "#c2452d", ground: "#8a3320", hill: "#5f2014", ufo: "#facc15", questions: 10, seconds: 12, sway: 2 },
];
