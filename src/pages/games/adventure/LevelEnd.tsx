import { Button } from "@/components/ui/button";
import { VocabularyItem } from "@/types";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Confetti } from "../components/Confetti";
import { SpeakButton } from "../components/GameShell";
import { shortMeaning } from "../utils";
import { Stars } from "./Stars";

interface LevelEndProps {
  won: boolean;
  stars: number;
  level: number;
  score: number;
  /** Các từ trả lời sai trong màn này. */
  missed: VocabularyItem[];
  hasNext: boolean;
  onNext: () => void;
  onRetry: () => void;
  onFinish: () => void;
}

/** Bảng tổng kết phủ lên màn chơi khi qua màn / hết mạng. */
export const LevelEnd = ({
  won,
  stars,
  level,
  score,
  missed,
  hasNext,
  onNext,
  onRetry,
  onFinish,
}: LevelEndProps) => {
  const { t } = useTranslation("games");
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => main.current?.focus(), []);
  const canNext = won && hasNext;

  return (
    <div className="absolute inset-0 z-30 flex overflow-auto bg-black/60 p-4 backdrop-blur-sm">
      {won && <Confetti />}
      <div
        role="dialog"
        aria-label={won ? t("level.won", { level }) : t("level.lost")}
        className="game-pop m-auto w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-2xl"
      >
        <div className="game-panel flex flex-col items-center gap-3 px-6 py-6 text-center">
          {won && <Stars value={stars} className="size-10" />}
          <h2 className="text-2xl font-bold">{won ? t("level.won", { level }) : t("level.lost")}</h2>
          <p className="text-sm">{t("shell.points", { count: score })}</p>
        </div>
        <div className="flex flex-col gap-4 p-5">
          {missed.length > 0 ? (
            <div>
              <div className="mb-2 text-sm font-semibold">{t("level.missed")}</div>
              <ul className="flex max-h-44 flex-col gap-1.5 overflow-auto">
                {missed.map((w) => (
                  <li key={w.id} className="flex items-center gap-3 rounded-lg bg-muted px-3 py-1.5 text-sm">
                    <span className="min-w-0 flex-1 break-words">
                      <strong>{w.text}</strong> · {shortMeaning(w.meaning)}
                    </span>
                    <SpeakButton word={w} className="size-8" />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-center text-sm text-muted-foreground">{t("result.noMistakes")}</p>
          )}
          <div className="flex flex-col gap-2">
            <Button ref={main} size="lg" className="game-solid" onClick={canNext ? onNext : onRetry}>
              {canNext ? t("level.next") : t("level.retry")}
            </Button>
            <div className="flex gap-2">
              {canNext && (
                <Button size="lg" variant="outline" className="flex-1" onClick={onRetry}>
                  {t("level.retry")}
                </Button>
              )}
              <Button size="lg" variant="outline" className="flex-1" onClick={onFinish}>
                {t("level.finish")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
