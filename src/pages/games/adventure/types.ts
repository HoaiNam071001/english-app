import { VocabularyItem } from "@/types";
import { WordDeck } from "./questions";

/** Những gì khung AdventureGame đưa cho sân chơi của từng trò (3D / 2D). */
export interface StageProps {
  level: number;
  questions: number;
  deck: WordDeck;
  pool: VocabularyItem[];
  paused: boolean;
  /** Hết mạng: sân chơi cho nhân vật ngã rồi đứng yên. */
  dead: boolean;
  lives: number;
  onAnswer: (word: VocabularyItem, correct: boolean, given?: string) => void;
  onLife: (delta: 1 | -1) => void;
  onPoints: (points: number) => void;
  onComplete: () => void;
}

export const MAX_LIVES = 3;
