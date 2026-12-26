export interface TowerWorld {
  id: string;
  sky: string;
  horizon: string;
  island: string;
  /** Sắc độ (0–360) của tầng đầu và mức đổi màu qua mỗi tầng. */
  hue: number;
  hueStep: number;
  night: boolean;
  /** Đơn vị / giây của khối đang trượt. */
  speed: number;
  questions: number;
}

export const TOWER_WORLDS: TowerWorld[] = [
  { id: "candy", sky: "#7cc7ff", horizon: "#ffe3f1", island: "#7ed67e", hue: 330, hueStep: 14, night: false, speed: 5, questions: 6 },
  { id: "sunset", sky: "#ff6f61", horizon: "#ffd9a0", island: "#d99a4e", hue: 20, hueStep: 11, night: false, speed: 6, questions: 7 },
  { id: "ocean", sky: "#1487c9", horizon: "#b8f3ec", island: "#f2dc9b", hue: 170, hueStep: 10, night: false, speed: 7, questions: 8 },
  { id: "aurora", sky: "#0a1240", horizon: "#2b8f86", island: "#4b6a8a", hue: 130, hueStep: 17, night: true, speed: 8, questions: 9 },
  { id: "cosmos", sky: "#0a0320", horizon: "#7a2a8f", island: "#5b4a8a", hue: 260, hueStep: 23, night: true, speed: 9.2, questions: 11 },
];
