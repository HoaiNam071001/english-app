import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { playAudio } from "@/utils/audio";
import { Lightbulb } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { pop } from "../meta";
import { GameProps } from "../types";
import { useGameRun } from "../useGameRun";
import { isPlainKey, sentenceTokens, shortMeaning, shuffle } from "../utils";
import { AnswerFeedback, GameShell, StatPill, StreakPill } from "./GameShell";

const POINTS = 120;
const HINT_PENALTY = 15;

export const SentenceGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const run = useGameRun(onFinish);
  const { answer, finish } = run;
  const [queue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  /** Vị trí (trong `chips`) của các mảnh đã đặt, theo thứ tự. */
  const [placed, setPlaced] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [failedChecks, setFailedChecks] = useState(0);
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);

  const word: VocabularyItem = queue[index];
  const tokens = useMemo(() => sentenceTokens(word) ?? [], [word]);
  const chips = useMemo(() => {
    // Mức Khó: lẫn thêm vài mảnh của câu khác
    const others = queue
      .filter((w) => w !== word)
      .flatMap((w) => sentenceTokens(w) ?? [])
      .filter((c) => !tokens.includes(c));
    return shuffle([...tokens, ...shuffle(others).slice(0, tuning.decoys)]);
  }, [tokens, queue, word, tuning.decoys]);
  const full = placed.length === tokens.length;
  const built = placed.map((i) => chips[i]);
  const points = Math.max(30, POINTS - hints * HINT_PENALTY);

  const place = (next: number[]) => {
    setPlaced(next);
    setChecked(false);
  };

  const settle = useCallback(
    (correct: boolean, given?: string) => {
      setResult(correct);
      answer(word.id!, correct, points, given);
      void playAudio(undefined, tokens.join(" "));
    },
    [answer, word, points, tokens],
  );

  const check = useCallback(() => {
    if (!full || result !== null) return;
    if (chips.length && placed.every((c, i) => chips[c] === tokens[i])) return settle(true);
    if (failedChecks + 1 >= tuning.sentenceChecks) return settle(false, placed.map((c) => chips[c]).join(" "));
    setFailedChecks(failedChecks + 1);
    setChecked(true);
  }, [full, result, placed, chips, tokens, failedChecks, settle, tuning.sentenceChecks]);

  const next = useCallback(() => {
    if (index + 1 >= queue.length) return finish();
    setIndex(index + 1);
    setPlaced([]);
    setHints(0);
    setFailedChecks(0);
    setChecked(false);
    setResult(null);
  }, [index, queue.length, finish]);

  /** Giữ phần đầu đã đúng rồi đặt thêm 1 mảnh đúng. */
  const hint = () => {
    let keep = 0;
    while (keep < placed.length && chips[placed[keep]] === tokens[keep]) keep++;
    if (keep >= tokens.length) return;
    const kept = placed.slice(0, keep);
    place([...kept, chips.findIndex((c, i) => c === tokens[keep] && !kept.includes(i))]);
    setHints((n) => n + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e)) return;
      if (e.key === "Backspace" && result === null) {
        setPlaced((p) => p.slice(0, -1));
        setChecked(false);
      } else if (e.key === "Enter" && result !== null) next();
      // Enter trên 1 mảnh đang được chọn bằng bàn phím là để bấm mảnh đó
      else if (e.key === "Enter" && full && !(e.target instanceof HTMLButtonElement)) check();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result, full, next, check]);

  const chipClass = "min-h-12 rounded-xl border-2 px-4 py-2 text-lg font-semibold cursor-pointer disabled:cursor-default";

  return (
    <GameShell
      gameId="sentence"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (result !== null ? 1 : 0)}
      total={queue.length}
      progressLabel={t("shell.question", { current: index + 1, total: queue.length })}
      onExit={onExit}
      right={
        <>
          <StreakPill streak={run.streak} />
          <StatPill>{t("shell.points", { count: run.score })}</StatPill>
        </>
      }
    >
      <section
        aria-label={t("shell.questionLabel")}
        className="game-panel flex flex-col items-center gap-1 rounded-3xl px-6 py-5 text-center"
      >
        <h1 className="text-[13px] font-medium">{t("sentence.title")}</h1>
        <div className="text-2xl font-bold break-words">
          {word.text} · {shortMeaning(word.meaning)}
        </div>
      </section>

      <div
        role="group"
        aria-label={t("sentence.answer")}
        className={cn(
          "game-tint flex min-h-36 flex-wrap content-start gap-2.5 rounded-3xl border-2 border-dashed p-4",
          checked && "game-shake",
        )}
      >
        {!built.length && <p className="m-auto text-sm text-muted-foreground">{t("sentence.empty")}</p>}
        {placed.map((chip, i) => {
          const right = chips[chip] === tokens[i];
          return (
            <button
              key={chip}
              type="button"
              disabled={result !== null}
              onClick={() => place(placed.filter((c) => c !== chip))}
              className={cn(
                chipClass,
                (checked || result !== null) && !right
                  ? "border-red-400 bg-red-100 text-red-900 dark:border-red-500/60 dark:bg-red-500/20 dark:text-red-100"
                  : result
                    ? "border-green-500 bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-100"
                    : pop(chip).tile,
              )}
            >
              {chips[chip]}
            </button>
          );
        })}
      </div>

      {checked && (
        <p role="status" className="text-center text-sm font-semibold text-red-700 dark:text-red-300">
          {t("sentence.almost", { count: tuning.sentenceChecks - failedChecks })}
        </p>
      )}

      {result === null ? (
        <>
          <div role="group" aria-label={t("sentence.chips")} className="flex flex-wrap justify-center gap-2.5">
            {chips.map((c, i) => {
              const used = placed.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={used || full}
                  onClick={() => place([...placed, i])}
                  className={cn(
                    chipClass,
                    used ? "border-dashed bg-transparent text-transparent" : cn("shadow-sm", pop(i).tile, pop(i).hover),
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button variant="outline" size="lg" onClick={hint}>
              <Lightbulb />
              {t("sentence.hint", { points: HINT_PENALTY })}
            </Button>
            <Button size="lg" className="game-solid" disabled={!full} onClick={check}>
              {t("listen.check")}
            </Button>
          </div>
        </>
      ) : (
        <AnswerFeedback
          correct={result}
          word={word}
          title={result ? t("feedback.correct", { points }) : t("sentence.wrong", { sentence: tokens.join(" ") })}
          showExample={false}
          action={
            <Button size="lg" onClick={next}>
              {t("feedback.next")}
            </Button>
          }
        />
      )}
    </GameShell>
  );
};
