import { VocabularyItem } from "@/types";
import {
  Headphones,
  LayoutGrid,
  ListChecks,
  LucideIcon,
  Shuffle,
  TextCursorInput,
  Zap,
} from "lucide-react";
import { GameId } from "./types";
import { findBlank, hasMeaning, isScramblable } from "./utils";

export interface GameMeta {
  id: GameId;
  icon: LucideIcon;
  /** Màu chip icon, cùng kiểu với TOPIC_COLORS (Tailwind -100 / -700, dark -500/10 / -400). */
  chip: string;
  /** Từ nào chơi được game này. */
  eligible: (w: VocabularyItem) => boolean;
  /** Số từ tối thiểu trong lượt. */
  minWords: number;
  /** Cần bao nhiêu từ có nghĩa trong kho để làm đáp án nhiễu. */
  minPool: number;
}

export const GAMES: GameMeta[] = [
  {
    id: "match",
    icon: LayoutGrid,
    chip: "bg-orange-100 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400",
    eligible: hasMeaning,
    minWords: 2,
    minPool: 2,
  },
  {
    id: "quiz",
    icon: ListChecks,
    chip: "bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400",
    eligible: hasMeaning,
    minWords: 1,
    minPool: 4,
  },
  {
    id: "listen",
    icon: Headphones,
    chip: "bg-teal-100 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400",
    eligible: (w) => hasMeaning(w) && /[a-z]/i.test(w.text),
    minWords: 1,
    minPool: 1,
  },
  {
    id: "scramble",
    icon: Shuffle,
    chip: "bg-violet-100 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400",
    eligible: (w) => hasMeaning(w) && isScramblable(w),
    minWords: 1,
    minPool: 1,
  },
  {
    id: "fill",
    icon: TextCursorInput,
    chip: "bg-pink-100 text-pink-700 dark:bg-pink-500/10 dark:text-pink-400",
    eligible: (w) => hasMeaning(w) && !!findBlank(w),
    minWords: 1,
    minPool: 4,
  },
  {
    id: "challenge",
    icon: Zap,
    chip: "bg-primary text-primary-foreground",
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
];

export const getGameMeta = (id: GameId) => GAMES.find((g) => g.id === id)!;

/** Trạng thái đúng / sai / đang chọn dùng chung cho mọi ô đáp án. */
export const ANSWER_STATE = {
  idle: "border-border bg-card hover:border-primary/60",
  selected: "border-primary bg-primary/15 text-foreground",
  correct:
    "border-green-300 bg-green-100 text-green-900 dark:border-green-500/40 dark:bg-green-500/15 dark:text-green-200",
  wrong:
    "border-red-300 bg-red-100 text-red-900 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200",
  muted: "border-border bg-card text-muted-foreground",
} as const;
