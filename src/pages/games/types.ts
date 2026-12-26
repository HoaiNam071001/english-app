import { VocabularyItem } from "@/types";
import type { Difficulty, RecordKey } from "./difficulty";

export type GameId =
  | "space"
  | "island"
  | "penalty"
  | "ufo"
  | "tower"
  | "snake"
  | "miner"
  | "castle"
  | "match"
  | "quiz"
  | "memory"
  | "truefalse"
  | "listen"
  | "scramble"
  | "hangman"
  | "wordsearch"
  | "fill"
  | "sentence"
  | "balloon"
  | "challenge";

/** Nhóm kỹ năng, dùng để lọc ở màn chọn trò chơi. */
export type GameSkill = "3d" | "2d" | "meaning" | "spelling" | "context" | "speed";

/** Kết quả của 1 lần trả lời (1 từ có thể xuất hiện nhiều lần, vd. ở Thử thách 60 giây). */
export interface GameAnswer {
  wordId: string;
  correct: boolean;
  /** Đáp án người chơi đã chọn / gõ (khi sai), để hiện ở màn kết quả. */
  given?: string;
}

export interface GameOutcome {
  gameId: GameId;
  difficulty: Difficulty;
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
  onFinish: (outcome: Omit<GameOutcome, "gameId" | "difficulty">) => void;
  /** Hỏi lại rồi mới thoát; xong mà game vẫn còn trên màn hình nghĩa là người chơi chọn chơi tiếp. */
  onExit: () => void | Promise<void>;
}

export interface GameStats {
  /** Ngày chơi gần nhất, dạng YYYY-MM-DD theo giờ máy. */
  lastPlayed?: string;
  streakDays: number;
  today: { date: string; words: number };
  best: Partial<Record<RecordKey, number>>;
  /** Số lần sai của từng từ (giảm dần khi trả lời đúng). */
  wrong: Record<string, number>;
  /** Các game mà từ này đã được trả lời đúng liên tiếp (sai 1 lần là xoá). */
  correctIn: Record<string, GameId[]>;
}
