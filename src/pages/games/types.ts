import { VocabularyItem } from "@/types";

export type GameId = "match" | "quiz" | "listen" | "scramble" | "fill" | "challenge";

/** Kết quả của 1 lần trả lời (1 từ có thể xuất hiện nhiều lần, vd. ở Thử thách 60 giây). */
export interface GameAnswer {
  wordId: string;
  correct: boolean;
  /** Đáp án người chơi đã chọn / gõ (khi sai), để hiện ở màn kết quả. */
  given?: string;
}

export interface GameOutcome {
  gameId: GameId;
  answers: GameAnswer[];
  score: number;
  bestStreak: number;
  durationMs: number;
}

export interface GameProps {
  /** Các từ của lượt chơi này (đã lọc theo điều kiện của game). */
  words: VocabularyItem[];
  /** Toàn bộ từ có nghĩa, dùng để lấy đáp án nhiễu. */
  pool: VocabularyItem[];
  onFinish: (outcome: Omit<GameOutcome, "gameId">) => void;
  onExit: () => void;
}

export interface GameStats {
  /** Ngày chơi gần nhất, dạng YYYY-MM-DD theo giờ máy. */
  lastPlayed?: string;
  streakDays: number;
  today: { date: string; words: number };
  best: Partial<Record<GameId, number>>;
  /** Số lần sai của từng từ (giảm dần khi trả lời đúng). */
  wrong: Record<string, number>;
  /** Các game mà từ này đã được trả lời đúng liên tiếp (sai 1 lần là xoá). */
  correctIn: Record<string, GameId[]>;
}
