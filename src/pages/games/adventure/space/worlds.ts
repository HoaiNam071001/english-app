export type PropShape = "tower" | "candy" | "crystal" | "spike" | "monolith";

export interface SpaceWorld {
  id: string;
  sky: string;
  horizon: string;
  ground: string;
  line: string;
  sun: string;
  planet: string;
  props: PropShape;
  propColors: string[];
  /** Đơn vị / giây. */
  speed: number;
  questions: number;
  /** Tỉ lệ hàng thiên thạch chặn 2 làn thay vì 1. */
  doubleRows: number;
}

export const SPACE_WORLDS: SpaceWorld[] = [
  {
    id: "neon",
    sky: "#1a0b52",
    horizon: "#e0408f",
    ground: "#12063a",
    line: "#22d3ee",
    sun: "#ffc857",
    planet: "#7c3aed",
    props: "tower",
    propColors: ["#7c3aed", "#0ea5e9", "#db2777"],
    speed: 26,
    questions: 5,
    doubleRows: 0.1,
  },
  {
    id: "candy",
    sky: "#6d28d9",
    horizon: "#ff9d76",
    ground: "#6b2360",
    line: "#ff9ee5",
    sun: "#fff0a3",
    planet: "#fb7185",
    props: "candy",
    propColors: ["#f472b6", "#fbbf24", "#34d399", "#60a5fa"],
    speed: 29,
    questions: 6,
    doubleRows: 0.25,
  },
  {
    id: "ice",
    sky: "#07315f",
    horizon: "#67c7dd",
    ground: "#0a3a5c",
    line: "#c4eeff",
    sun: "#f4fbff",
    planet: "#38bdf8",
    props: "crystal",
    propColors: ["#7dd3fc", "#a5f3fc", "#818cf8"],
    speed: 32,
    questions: 7,
    doubleRows: 0.4,
  },
  {
    id: "lava",
    sky: "#260406",
    horizon: "#f0560f",
    ground: "#240808",
    line: "#ff6a1f",
    sun: "#ffd23f",
    planet: "#b91c1c",
    props: "spike",
    propColors: ["#7f1d1d", "#9a3412", "#dc2626"],
    speed: 35,
    questions: 8,
    doubleRows: 0.55,
  },
  {
    id: "galaxy",
    sky: "#04051c",
    horizon: "#5b21b6",
    ground: "#07031c",
    line: "#a3e635",
    sun: "#e9d5ff",
    planet: "#f59e0b",
    props: "monolith",
    propColors: ["#22d3ee", "#a3e635", "#e879f9", "#fbbf24"],
    speed: 38,
    questions: 10,
    doubleRows: 0.7,
  },
];
