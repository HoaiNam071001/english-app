import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { Check, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { TimerBar } from "../adventure/TimerBar";
import { useDifficulty } from "../difficulty";
import { GameProps } from "../types";
import { useElapsed, useGameRun } from "../useGameRun";
import { isPlainKey, phoneticText, pickDistractors, shortMeaning, shuffle } from "../utils";
import { AnswerFeedback, GameShell, SpeakButton, StatPill, StreakPill, TimerPill } from "./GameShell";

const POINTS = 60;
/** Mức Khó: phải trả lời trong chừng này giây. */
const HARD_SECONDS = 5;

interface Statement {
  word: VocabularyItem;
  /** Nghĩa đang hiện trên thẻ, có thể là nghĩa của từ khác. */
  shown: string;
  isTrue: boolean;
}

const makeStatements = (words: VocabularyItem[], pool: VocabularyItem[]): Statement[] =>
  shuffle(words).map((word) => {
    const meaning = (w: VocabularyItem) => shortMeaning(w.meaning);
    const other = Math.random() < 0.5 ? pickDistractors(word, pool, 1, meaning)[0] : undefined;
    return { word, shown: meaning(other ?? word), isTrue: !other };
  });

export const TrueFalseGame = ({ words, pool, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { difficulty } = useDifficulty();
  const run = useGameRun(onFinish);
  const { answer, finish } = run;
  const elapsed = useElapsed(run.startedAt);
  const [queue] = useState(() => makeStatements(words, pool));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<boolean | null>(null);

  const { word, shown, isTrue } = queue[index];
  const answered = picked !== null;
  const correct = picked === isTrue;
  const ipa = phoneticText(word);

  const choose = useCallback(
    (value: boolean) => {
      if (picked !== null) return;
      setPicked(value);
      answer(word.id!, value === isTrue, POINTS, value ? shown : t("truefalse.false"));
    },
    [picked, answer, word, isTrue, shown, t],
  );

  const next = useCallback(() => {
    if (index + 1 >= queue.length) return finish();
    setIndex(index + 1);
    setPicked(null);
  }, [index, queue.length, finish]);

  // Câu "Sai" cần thêm chút thời gian để đọc nghĩa đúng
  useEffect(() => {
    if (!answered || !correct) return;
    const id = setTimeout(next, isTrue ? 900 : 2000);
    return () => clearTimeout(id);
  }, [answered, correct, isTrue, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e)) return;
      if (e.key === "ArrowLeft") choose(false);
      else if (e.key === "ArrowRight") choose(true);
      else if (e.key === "Enter" && answered) next();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, next, answered]);

  return (
    <GameShell
      gameId="truefalse"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (answered ? 1 : 0)}
      total={queue.length}
      progressLabel={t("shell.question", { current: index + 1, total: queue.length })}
      onExit={onExit}
      right={
        <>
          <TimerPill ms={elapsed} />
          <StreakPill streak={run.streak} />
          <StatPill>{t("shell.points", { count: run.score })}</StatPill>
        </>
      }
    >
      <h1 className="text-center text-2xl font-bold">{t("truefalse.title")}</h1>
      {difficulty === "hard" && (
        <TimerBar key={index} seconds={HARD_SECONDS} paused={answered} onEnd={() => choose(!isTrue)} />
      )}
      <section
        key={index}
        aria-label={t("shell.questionLabel")}
        className="game-panel game-pop flex flex-col items-center gap-3 rounded-3xl px-6 py-8 text-center shadow-lg"
      >
        <div className="flex max-w-full items-center gap-3">
          <span className="min-w-0 text-4xl font-bold break-words">{word.text}</span>
          <SpeakButton word={word} />
        </div>
        {ipa && <span className="text-sm">{ipa}</span>}
        <span aria-hidden="true" className="text-2xl font-bold">
          =
        </span>
        <span className="rounded-2xl bg-white px-6 py-3 text-2xl font-bold text-slate-900 break-words">{shown}</span>
      </section>
      <div className="grid grid-cols-2 gap-4">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            disabled={answered}
            onClick={() => choose(value)}
            className={cn(
              "flex min-h-20 items-center justify-center gap-2.5 rounded-2xl text-xl font-bold text-white transition-transform motion-reduce:transition-none",
              value ? "bg-emerald-700" : "bg-rose-700",
              !answered && "cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5",
              answered && picked !== value && "opacity-40",
            )}
          >
            {value ? <Check className="size-7" /> : <X className="size-7" />}
            {t(value ? "truefalse.true" : "truefalse.false")}
          </button>
        ))}
      </div>
      {answered ? (
        <AnswerFeedback
          correct={correct}
          word={word}
          title={correct ? t("feedback.correct", { points: POINTS }) : t("feedback.wrongRetry")}
          action={
            !correct && (
              <Button size="lg" onClick={next}>
                {t("feedback.next")}
              </Button>
            )
          }
        />
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">{t("truefalse.keys")}</p>
      )}
    </GameShell>
  );
};
