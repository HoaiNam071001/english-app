export interface PenaltyWorld {
  id: string;
  sky: string;
  horizon: string;
  /** 2 sọc cỏ xen kẽ. */
  grass: [string, string];
  keeper: string;
  crowd: string[];
  night: boolean;
  questions: number;
  /** Giây để chọn góc và sút. */
  seconds: number;
}

export const PENALTY_WORLDS: PenaltyWorld[] = [
  {
    id: "village",
    sky: "#2f9be8",
    horizon: "#c9efff",
    grass: ["#4caf50", "#43a047"],
    keeper: "#f59e0b",
    crowd: ["#ef4444", "#facc15", "#ffffff", "#38bdf8"],
    night: false,
    questions: 5,
    seconds: 22,
  },
  {
    id: "beach",
    sky: "#ff7a59",
    horizon: "#ffe1a0",
    grass: ["#ecc37a", "#e3b768"],
    keeper: "#0ea5e9",
    crowd: ["#f472b6", "#fde047", "#2dd4bf", "#ffffff"],
    night: false,
    questions: 6,
    seconds: 20,
  },
  {
    id: "snow",
    sky: "#5c9cf0",
    horizon: "#eef7ff",
    grass: ["#e6f0fa", "#d5e4f3"],
    keeper: "#dc2626",
    crowd: ["#2563eb", "#7dd3fc", "#ffffff", "#a78bfa"],
    night: false,
    questions: 7,
    seconds: 18,
  },
  {
    id: "city",
    sky: "#0b1038",
    horizon: "#4c2a85",
    grass: ["#1f8a4c", "#1a7a42"],
    keeper: "#e879f9",
    crowd: ["#22d3ee", "#f472b6", "#fde047", "#a3e635"],
    night: true,
    questions: 8,
    seconds: 16,
  },
  {
    id: "final",
    sky: "#120626",
    horizon: "#a3324a",
    grass: ["#158045", "#106b39"],
    keeper: "#111827",
    crowd: ["#fbbf24", "#ef4444", "#ffffff", "#fb923c"],
    night: true,
    questions: 10,
    seconds: 14,
  },
];
