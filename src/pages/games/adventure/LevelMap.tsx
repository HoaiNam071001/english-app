import { cn } from "@/lib/utils";
import { Lock, Play } from "lucide-react";
import { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Stars } from "./Stars";

export interface LevelCard {
  name: string;
  /** 3 màu trời → chân trời → đất của màn, dùng làm tranh nhỏ trên thẻ. */
  colors: [string, string, string];
  questions: number;
}

interface LevelMapProps {
  title: string;
  help: ReactNode;
  levels: LevelCard[];
  stars: number[];
  isUnlocked: (level: number) => boolean;
  onPick: (level: number) => void;
}

/** Tranh phong cảnh nhỏ vẽ bằng màu của màn chơi. */
const Scenery = ({ colors: [sky, glow, ground], seed }: { colors: LevelCard["colors"]; seed: number }) => (
  <svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 size-full">
    <defs>
      <linearGradient id={`sky-${seed}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={sky} />
        <stop offset="1" stopColor={glow} />
      </linearGradient>
    </defs>
    <rect width="200" height="260" fill={`url(#sky-${seed})`} />
    <circle cx={150 - seed * 18} cy={98 + (seed % 2) * 12} r="20" fill="#fff" opacity="0.75" />
    <path d={`M0 170 L${40 + seed * 8} 105 L95 165 L${140 - seed * 6} 92 L200 160 V260 H0Z`} fill={ground} opacity="0.45" />
    <path d="M0 200 Q50 165 100 195 T200 185 V260 H0Z" fill={ground} opacity="0.75" />
    <path d="M0 225 Q60 205 120 224 T200 215 V260 H0Z" fill={ground} />
    <rect y="150" width="200" height="110" fill="#000" opacity="0.38" />
  </svg>
);

export const LevelMap = ({ title, help, levels, stars, isUnlocked, onPick }: LevelMapProps) => {
  const { t } = useTranslation("games");
  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
        <div className="text-sm text-muted-foreground mt-2 max-w-2xl mx-auto leading-relaxed">{help}</div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        {levels.map((lv, i) => {
          const open = isUnlocked(i);
          return (
            <button
              key={lv.name}
              type="button"
              disabled={!open}
              onClick={() => onPick(i)}
              className={cn(
                "group relative h-60 overflow-hidden rounded-2xl text-left text-white shadow-md outline-none focus-visible:ring-4 focus-visible:ring-ring/60",
                open ? "game-card cursor-pointer" : "cursor-not-allowed grayscale-[0.85] brightness-75",
              )}
            >
              <Scenery colors={lv.colors} seed={i} />
              <span className="relative flex h-full flex-col justify-between p-4">
                <span className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-full bg-black/55 text-lg font-bold">
                    {i + 1}
                  </span>
                  <span className="flex size-10 items-center justify-center rounded-full bg-black/55">
                    {open ? <Play className="size-5 fill-current" /> : <Lock className="size-4.5" />}
                  </span>
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-lg font-bold leading-tight">{lv.name}</span>
                  <span className="text-xs">
                    {open ? t("level.questions", { count: lv.questions }) : t("level.locked")}
                  </span>
                  <Stars value={stars[i] ?? 0} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
