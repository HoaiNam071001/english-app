import { createContext, useContext } from "react";
import { GameId } from "./types";

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

interface Tuning {
  /** Số đáp án ở câu trắc nghiệm / trong các trò phiêu lưu. */
  options: number;
  stageOptions: number;
  /** Số mạng của các trò phiêu lưu và Thử thách 60 giây. */
  lives: number;
  /** Hệ số tốc độ của vật chuyển động (quái, bóng, phi thuyền…). */
  speed: number;
  /** Hệ số thời gian cho mỗi lượt trả lời có đếm giờ. */
  time: number;
  /** Số cặp mỗi vòng: ghép cặp / lật thẻ. */
  pairs: number;
  /** Số cánh hoa ở trò đoán chữ. */
  petals: number;
  /** Lật nhầm / kiểm tra sai bao nhiêu lần thì từ đó tính là sai. */
  memoryMisses: number;
  sentenceChecks: number;
  /** Số chữ / mảnh câu thừa để gây nhiễu. */
  decoys: number;
}

/** Mức "Vừa" giữ nguyên luật gốc của từng trò. */
export const TUNING: Record<Difficulty, Tuning> = {
  easy: {
    options: 3,
    stageOptions: 3,
    lives: 5,
    speed: 0.78,
    time: 1.6,
    pairs: 4,
    petals: 8,
    memoryMisses: 5,
    sentenceChecks: 3,
    decoys: 0,
  },
  medium: {
    options: 4,
    stageOptions: 4,
    lives: 3,
    speed: 1,
    time: 1,
    pairs: 6,
    petals: 6,
    memoryMisses: 3,
    sentenceChecks: 2,
    decoys: 0,
  },
  hard: {
    options: 6,
    stageOptions: 4,
    lives: 2,
    speed: 1.28,
    time: 0.65,
    pairs: 8,
    petals: 4,
    memoryMisses: 2,
    sentenceChecks: 1,
    decoys: 2,
  },
};

/** Màu nút của từng mức; chữ trắng đọc rõ trên cả 3. */
export const DIFFICULTY_STYLE: Record<Difficulty, string> = {
  easy: "bg-green-700 hover:bg-green-800",
  medium: "bg-amber-700 hover:bg-amber-800",
  hard: "bg-red-700 hover:bg-red-800",
};

export const DifficultyContext = createContext<Difficulty>("medium");

/** Độ khó của lượt đang chơi, kèm các thông số tương ứng. */
export const useDifficulty = () => {
  const difficulty = useContext(DifficultyContext);
  return { difficulty, tuning: TUNING[difficulty] };
};

/** Khoá lưu kỷ lục / số sao. Mức "Vừa" dùng khoá cũ để giữ thành tích đã có. */
export const recordKey = (game: GameId, difficulty: Difficulty) =>
  difficulty === "medium" ? game : (`${game}:${difficulty}` as const);
export type RecordKey = ReturnType<typeof recordKey>;
