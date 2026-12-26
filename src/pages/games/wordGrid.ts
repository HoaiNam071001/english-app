import { Difficulty } from "./difficulty";
import { shuffle } from "./utils";

export interface WordGrid {
  size: number;
  /** size × size chữ cái, theo từng hàng. */
  cells: string[];
  /** Vị trí các ô của từng từ, cùng thứ tự với danh sách từ đưa vào. */
  placed: number[][];
}

const MIN_SIZE: Record<Difficulty, number> = { easy: 8, medium: 8, hard: 11 };
const TRIES_PER_SIZE = 40;
/** Hướng đọc [hàng, cột]: Dễ chỉ ngang + dọc, Vừa thêm chéo xuống, Khó thêm chéo lên và viết ngược. */
const DIRECTIONS: Record<Difficulty, number[][]> = {
  easy: [[0, 1], [1, 0]],
  medium: [[0, 1], [1, 0], [1, 1]],
  hard: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0]],
};

const tryPlace = (words: string[], size: number, directions: number[][]): Omit<WordGrid, "size"> | null => {
  const cells: string[] = Array(size * size).fill("");
  const placed: number[][] = Array(words.length);
  const longestFirst = words.map((_, i) => i).sort((a, b) => words[b].length - words[a].length);

  for (const wi of longestFirst) {
    const word = words[wi];
    const spots: number[][] = [];
    for (const [dr, dc] of directions) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const endRow = r + dr * (word.length - 1);
          const endCol = c + dc * (word.length - 1);
          if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;
          const path = [...word].map((_, k) => (r + dr * k) * size + c + dc * k);
          if (path.every((cell, k) => !cells[cell] || cells[cell] === word[k])) spots.push(path);
        }
      }
    }
    if (!spots.length) return null;
    const path = shuffle(spots)[0];
    path.forEach((cell, k) => (cells[cell] = word[k]));
    placed[wi] = path;
  }
  return { cells, placed };
};

/** Giấu các từ (chỉ gồm a–z) vào bảng chữ; bảng tự nới rộng nếu không xếp vừa. */
export const buildWordGrid = (words: string[], difficulty: Difficulty = "medium"): WordGrid => {
  for (let size = Math.max(MIN_SIZE[difficulty], ...words.map((w) => w.length)); ; size++) {
    for (let i = 0; i < TRIES_PER_SIZE; i++) {
      const grid = tryPlace(words, size, DIRECTIONS[difficulty]);
      if (!grid) continue;
      const fill = "abcdefghijklmnopqrstuvwxyz";
      return {
        size,
        placed: grid.placed,
        cells: grid.cells.map((c) => c || fill[Math.floor(Math.random() * fill.length)]),
      };
    }
  }
};

/** Các ô trên đường thẳng từ a về phía b (tự bám vào hướng ngang / dọc / chéo gần nhất). */
export const lineCells = (a: number, b: number, size: number): number[] => {
  const [r0, c0] = [Math.floor(a / size), a % size];
  const [dr, dc] = [Math.floor(b / size) - r0, (b % size) - c0];
  const len = Math.max(Math.abs(dr), Math.abs(dc));
  if (!len) return [a];
  const [sr, sc] = [Math.round(dr / len), Math.round(dc / len)];
  const out: number[] = [];
  for (let k = 0; k <= len; k++) {
    const [r, c] = [r0 + sr * k, c0 + sc * k];
    if (r < 0 || c < 0 || r >= size || c >= size) break;
    out.push(r * size + c);
  }
  return out;
};
