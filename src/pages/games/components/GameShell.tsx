import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { Clock, Flame, Volume2, X } from "lucide-react";
import { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { gameVars, getGameMeta, pop } from "../meta";
import { DIFFICULTY_STYLE, useDifficulty } from "../difficulty";
import { GameId } from "../types";
import { speakWord } from "../speech";
import { formatDuration, phoneticText, shortMeaning } from "../utils";

interface GameShellProps {
  gameId: GameId;
  subtitle?: string;
  /** Câu hiện tại (bắt đầu từ 1) và tổng số câu; bỏ trống để ẩn thanh tiến độ. */
  current?: number;
  total?: number;
  progressLabel?: string;
  right?: ReactNode;
  /** normal: cột đọc; wide: bảng rộng; stage: sân chơi phủ hết phần còn lại của màn hình. */
  width?: "normal" | "wide" | "stage";
  onExit: () => void;
  children: ReactNode;
}

export const GameShell = ({
  gameId,
  subtitle,
  current,
  total,
  progressLabel,
  right,
  width = "normal",
  onExit,
  children,
}: GameShellProps) => {
  const { t } = useTranslation("games");
  const { difficulty } = useDifficulty();
  const meta = getGameMeta(gameId);
  const Icon = meta.icon;
  const pct = total ? Math.round(((current ?? 0) / total) * 100) : 0;

  return (
    <div style={gameVars(gameId)} className="game-wash -mx-4 px-4 flex flex-col min-h-full">
      <div className="sticky top-0 z-10 -mx-4 px-4 bg-background/95 backdrop-blur border-b">
        <div className="max-w-6xl mx-auto py-2 flex flex-wrap items-center gap-x-5 gap-y-2 min-h-14">
          <Button
            variant="outline"
            size="icon-lg"
            onClick={onExit}
            aria-label={t("shell.exit")}
          >
            <X />
          </Button>
          <div className="flex items-center gap-2.5">
            <div className="game-solid size-9 rounded-lg flex items-center justify-center">
              <Icon className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-base font-semibold leading-5">
                {t(`game.${gameId}.name`)}
                <span
                  className={cn(
                    "pointer-events-none rounded-full px-2 text-[11px] font-bold text-white",
                    DIFFICULTY_STYLE[difficulty],
                  )}
                >
                  {t(`difficulty.${difficulty}`)}
                </span>
              </div>
              {subtitle && (
                <div className="text-xs text-muted-foreground">{subtitle}</div>
              )}
            </div>
          </div>
          {total ? (
            <div className="flex-1 basis-56 min-w-0 flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {progressLabel ??
                    t("shell.question", { current: current, total })}
                </span>
                <span>{pct}%</span>
              </div>
              <div
                className="h-2.5 rounded-full bg-muted overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={current}
              >
                <div
                  className="game-gradient h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1" />
          )}
          {right && <div className="flex flex-wrap gap-2">{right}</div>}
        </div>
      </div>
      <div
        className={cn(
          "flex-1",
          width === "stage"
            ? "relative -mx-4 min-h-110 overflow-hidden"
            : "w-full mx-auto py-8 flex flex-col gap-5",
          width === "normal" && "max-w-3xl",
          width === "wide" && "max-w-6xl",
        )}
      >
        {children}
      </div>
    </div>
  );
};

/** Viên thông tin nhỏ trên thanh game (điểm, giờ, chuỗi đúng…). */
export const StatPill = ({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "brand" | "danger";
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-semibold tabular-nums [&_svg]:size-3.5",
      tone === "muted" && "bg-muted text-foreground",
      tone === "brand" && "bg-primary/15 text-orange-800 dark:text-orange-300",
      tone === "danger" &&
        "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
    )}
  >
    {children}
  </span>
);

export const TimerPill = ({ ms }: { ms: number }) => (
  <StatPill>
    <Clock />
    {formatDuration(ms)}
  </StatPill>
);

export const StreakPill = ({ streak }: { streak: number }) => {
  const { t } = useTranslation("games");
  return (
    <StatPill tone="brand">
      <Flame />
      {t("shell.streak", { count: streak })}
    </StatPill>
  );
};

export const SpeakButton = ({
  word,
  className,
}: {
  word: VocabularyItem;
  className?: string;
}) => {
  const { t } = useTranslation("games");
  return (
    <Button
      variant="outline"
      size="icon-lg"
      className={cn("rounded-full text-foreground", className)}
      onClick={() => speakWord(word)}
      aria-label={t("shell.listenTo", { word: word.text })}
    >
      <Volume2 />
    </Button>
  );
};

/** Khung báo đúng / sai sau mỗi câu, kèm nghĩa và câu ví dụ để học lại ngay. */
export const AnswerFeedback = ({
  correct,
  title,
  word,
  showExample = true,
  action,
}: {
  correct: boolean;
  title: string;
  word: VocabularyItem;
  showExample?: boolean;
  action?: ReactNode;
}) => {
  const ipa = phoneticText(word);
  const example = word.example?.split("\n").find((l) => l.trim());
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 rounded-xl border",
        correct
          ? "border-green-300 bg-green-50 text-green-900 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-100"
          : "border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-100",
      )}
    >
      <div className="flex-1 basis-80 min-w-0">
        <div className="text-[15px] font-bold mb-1">{title}</div>
        <div className="text-sm leading-5">
          <strong>{word.text}</strong>
          {ipa && <span className="opacity-80"> {ipa}</span>} ·{" "}
          {shortMeaning(word.meaning)}
          {showExample && example && (
            <span className="block mt-1 opacity-90 italic">“{example}”</span>
          )}
        </div>
      </div>
      {action}
    </div>
  );
};

/** Nhãn phím tắt nhỏ trong ô đáp án; `index` cho màu riêng của ô đó. */
export const KeyHint = ({
  children,
  tone,
  index,
}: {
  children: ReactNode;
  tone?: "correct" | "wrong";
  index: number;
}) => (
  <span
    className={cn(
      "size-7 shrink-0 rounded-md flex items-center justify-center text-[13px] font-semibold",
      !tone && pop(index).solid,
      tone === "correct" && "bg-green-700 text-white",
      tone === "wrong" && "bg-red-700 text-white",
    )}
  >
    {children}
  </span>
);
