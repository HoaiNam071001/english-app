import { VocabularyItem } from "@/types";
import {
  Blocks,
  Castle,
  Crosshair,
  Flower2,
  Goal,
  Grid3x3,
  Headphones,
  Layers,
  LayoutGrid,
  ListChecks,
  LucideIcon,
  PartyPopper,
  Pickaxe,
  Rocket,
  Shuffle,
  SquareStack,
  TextCursorInput,
  ThumbsUp,
  TreePalm,
  Worm,
  Zap,
} from "lucide-react";
import { CSSProperties } from "react";
import { GameId, GameSkill } from "./types";
import { findBlank, hasMeaning, isGridWord, isScramblable, sentenceTokens } from "./utils";

export interface GameMeta {
  id: GameId;
  icon: LucideIcon;
  skill: GameSkill;
  /** Màu riêng: [nhạt, chính, đậm]. Tông đậm phải đủ tương phản với chữ trắng. */
  colors: [string, string, string];
  /** Từ nào chơi được game này. */
  eligible: (w: VocabularyItem) => boolean;
  /** Số từ tối thiểu trong lượt. */
  minWords: number;
  /** Cần bao nhiêu từ có nghĩa trong kho để làm đáp án nhiễu. */
  minPool: number;
}

export const GAMES: GameMeta[] = [
  {
    id: "space",
    icon: Rocket,
    skill: "3d",
    colors: ["#22d3ee", "#7c3aed", "#5b21b6"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
  {
    id: "island",
    icon: TreePalm,
    skill: "2d",
    colors: ["#fde047", "#16a34a", "#15803d"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
  {
    id: "penalty",
    icon: Goal,
    skill: "3d",
    colors: ["#bef264", "#15803d", "#166534"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
  {
    id: "snake",
    icon: Worm,
    skill: "2d",
    colors: ["#a7f3d0", "#0e7490", "#155e75"],
    eligible: (w) => hasMeaning(w) && isScramblable(w),
    minWords: 4,
    minPool: 1,
  },
  {
    id: "ufo",
    icon: Crosshair,
    skill: "3d",
    colors: ["#5eead4", "#1d4ed8", "#1e3a8a"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
  {
    id: "miner",
    icon: Pickaxe,
    skill: "2d",
    colors: ["#fde047", "#b45309", "#92400e"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
  {
    id: "tower",
    icon: Layers,
    skill: "3d",
    colors: ["#fda4af", "#9333ea", "#7e22ce"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
  {
    id: "castle",
    icon: Castle,
    skill: "2d",
    colors: ["#fdba74", "#9f1239", "#881337"],
    eligible: (w) => hasMeaning(w) && isScramblable(w),
    minWords: 4,
    minPool: 4,
  },
  {
    id: "match",
    icon: LayoutGrid,
    skill: "meaning",
    colors: ["#fb923c", "#f97316", "#c2410c"],
    eligible: hasMeaning,
    minWords: 2,
    minPool: 2,
  },
  {
    id: "balloon",
    icon: PartyPopper,
    skill: "speed",
    colors: ["#38bdf8", "#0284c7", "#0369a1"],
    eligible: hasMeaning,
    minWords: 1,
    minPool: 4,
  },
  {
    id: "memory",
    icon: SquareStack,
    skill: "meaning",
    colors: ["#818cf8", "#4f46e5", "#4338ca"],
    eligible: hasMeaning,
    minWords: 2,
    minPool: 2,
  },
  {
    id: "hangman",
    icon: Flower2,
    skill: "spelling",
    colors: ["#fb7185", "#e11d48", "#be123c"],
    eligible: (w) => hasMeaning(w) && isScramblable(w),
    minWords: 1,
    minPool: 1,
  },
  {
    id: "wordsearch",
    icon: Grid3x3,
    skill: "spelling",
    colors: ["#a3e635", "#65a30d", "#4d7c0f"],
    eligible: (w) => hasMeaning(w) && isGridWord(w),
    minWords: 2,
    minPool: 2,
  },
  {
    id: "sentence",
    icon: Blocks,
    skill: "context",
    colors: ["#e879f9", "#c026d3", "#a21caf"],
    eligible: (w) => hasMeaning(w) && !!sentenceTokens(w),
    minWords: 1,
    minPool: 1,
  },
  {
    id: "quiz",
    icon: ListChecks,
    skill: "meaning",
    colors: ["#60a5fa", "#2563eb", "#1d4ed8"],
    eligible: hasMeaning,
    minWords: 1,
    minPool: 4,
  },
  {
    id: "truefalse",
    icon: ThumbsUp,
    skill: "meaning",
    colors: ["#34d399", "#059669", "#047857"],
    eligible: hasMeaning,
    minWords: 1,
    minPool: 2,
  },
  {
    id: "fill",
    icon: TextCursorInput,
    skill: "context",
    colors: ["#f472b6", "#db2777", "#be185d"],
    eligible: (w) => hasMeaning(w) && !!findBlank(w),
    minWords: 1,
    minPool: 4,
  },
  {
    id: "scramble",
    icon: Shuffle,
    skill: "spelling",
    colors: ["#a78bfa", "#7c3aed", "#6d28d9"],
    eligible: (w) => hasMeaning(w) && isScramblable(w),
    minWords: 1,
    minPool: 1,
  },
  {
    id: "listen",
    icon: Headphones,
    skill: "spelling",
    colors: ["#2dd4bf", "#0d9488", "#0f766e"],
    eligible: (w) => hasMeaning(w) && /[a-z]/i.test(w.text),
    minWords: 1,
    minPool: 1,
  },
  {
    id: "challenge",
    icon: Zap,
    skill: "speed",
    colors: ["#fbbf24", "#dc2626", "#b91c1c"],
    eligible: hasMeaning,
    minWords: 4,
    minPool: 4,
  },
];

export const getGameMeta = (id: GameId) => GAMES.find((g) => g.id === id)!;

/** Gắn màu của game lên 1 khối; các class .game-* trong games.css sẽ dùng theo. */
export const gameVars = (id: GameId) => {
  const [from, to, strong] = getGameMeta(id).colors;
  return { "--g-from": from, "--g-to": to, "--g-strong": strong } as CSSProperties;
};

/**
 * Bảng màu cho các ô đứng cạnh nhau (đáp án, cặp đã ghép, từ đã tìm thấy, cánh hoa…).
 * 4 màu đầu dùng cho đáp án nên tránh xanh lá / đỏ, kẻo nhầm với đúng / sai.
 */
export const POP = [
  {
    hex: "#38bdf8",
    tile: "border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-100",
    hover: "hover:border-sky-500 hover:bg-sky-100 dark:hover:bg-sky-500/25",
    solid: "bg-sky-700 text-white",
  },
  {
    hex: "#a78bfa",
    tile: "border-violet-300 bg-violet-50 text-violet-950 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-100",
    hover: "hover:border-violet-500 hover:bg-violet-100 dark:hover:bg-violet-500/25",
    solid: "bg-violet-700 text-white",
  },
  {
    hex: "#fbbf24",
    tile: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100",
    hover: "hover:border-amber-500 hover:bg-amber-100 dark:hover:bg-amber-500/25",
    solid: "bg-amber-700 text-white",
  },
  {
    hex: "#f472b6",
    tile: "border-pink-300 bg-pink-50 text-pink-950 dark:border-pink-500/40 dark:bg-pink-500/15 dark:text-pink-100",
    hover: "hover:border-pink-500 hover:bg-pink-100 dark:hover:bg-pink-500/25",
    solid: "bg-pink-700 text-white",
  },
  {
    hex: "#2dd4bf",
    tile: "border-teal-300 bg-teal-50 text-teal-950 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-100",
    hover: "hover:border-teal-500 hover:bg-teal-100 dark:hover:bg-teal-500/25",
    solid: "bg-teal-700 text-white",
  },
  {
    hex: "#fb923c",
    tile: "border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-100",
    hover: "hover:border-orange-500 hover:bg-orange-100 dark:hover:bg-orange-500/25",
    solid: "bg-orange-700 text-white",
  },
  {
    hex: "#818cf8",
    tile: "border-indigo-300 bg-indigo-50 text-indigo-950 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-100",
    hover: "hover:border-indigo-500 hover:bg-indigo-100 dark:hover:bg-indigo-500/25",
    solid: "bg-indigo-700 text-white",
  },
  {
    hex: "#a3e635",
    tile: "border-lime-400 bg-lime-50 text-lime-950 dark:border-lime-500/40 dark:bg-lime-500/15 dark:text-lime-100",
    hover: "hover:border-lime-500 hover:bg-lime-100 dark:hover:bg-lime-500/25",
    solid: "bg-lime-700 text-white",
  },
] as const;

export const pop = (i: number) => POP[i % POP.length];

/** Trạng thái đúng / sai / đang chọn dùng chung cho mọi ô đáp án. */
export const ANSWER_STATE = {
  selected: "border-primary bg-primary/15 text-foreground",
  correct:
    "border-green-500 bg-green-100 text-green-900 dark:border-green-500/60 dark:bg-green-500/20 dark:text-green-100",
  wrong:
    "border-red-400 bg-red-100 text-red-900 dark:border-red-500/60 dark:bg-red-500/20 dark:text-red-100",
  muted: "border-border bg-card text-muted-foreground",
} as const;
