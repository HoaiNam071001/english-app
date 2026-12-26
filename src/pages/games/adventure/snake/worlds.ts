export interface SnakeWorld {
  id: string;
  /** 2 ô nền xen kẽ. */
  field: [string, string];
  frame: string;
  /** Màu thân rắn: đầu → đuôi. */
  snake: [string, string];
  rock: string;
  rocks: number;
  decoys: number;
  /** Giây cho mỗi bước đi. */
  step: number;
  questions: number;
}

export const SNAKE_WORLDS: SnakeWorld[] = [
  { id: "garden", field: ["#a7e07a", "#98d568"], frame: "#2f6b2a", snake: ["#2563eb", "#7dd3fc"], rock: "#7c8a99", rocks: 0, decoys: 2, step: 0.22, questions: 4 },
  { id: "sand", field: ["#f7dc9c", "#f1d088"], frame: "#8a4b16", snake: ["#0f766e", "#5eead4"], rock: "#b45309", rocks: 4, decoys: 3, step: 0.2, questions: 5 },
  { id: "candy", field: ["#fcd3e8", "#f9bfdd"], frame: "#8e2467", snake: ["#7c3aed", "#d8b4fe"], rock: "#db2777", rocks: 5, decoys: 4, step: 0.185, questions: 5 },
  { id: "ice", field: ["#d6ecfb", "#c3e1f7"], frame: "#1d4a78", snake: ["#dc2626", "#fca5a5"], rock: "#4b84b8", rocks: 7, decoys: 5, step: 0.17, questions: 6 },
  { id: "neon", field: ["#1b1f4b", "#22275c"], frame: "#0b0d2a", snake: ["#a3e635", "#22d3ee"], rock: "#e879f9", rocks: 9, decoys: 6, step: 0.155, questions: 7 },
];
