import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Lightbulb } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { ANSWER_STATE, pop } from "../meta";
import { GameAnswer, GameProps } from "../types";
import { findBlank, isPlainKey, pickDistractors, shortMeaning, shuffle } from "../utils";
import { AnswerFeedback, GameShell, KeyHint, StatPill, StreakPill } from "./GameShell";

const POINTS = 60;
const HINT_PENALTY = 5;

export const FillBlankGame = ({ words, pool, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const [queue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [startedAt] = useState(() => Date.now());

  const answers = useRef<GameAnswer[]>([]);
  const best = useRef(0);
  const finished = useRef(false);

  const word = queue[index];
  const blank = useMemo(() => (word ? findBlank(word) : null), [word]);
  const options = useMemo(
    () =>
      word
        ? shuffle([word, ...pickDistractors(word, pool, tuning.options - 1, (w) => w.text)]).map((w) => ({
            id: w.id!,
            label: w.text,
          }))
        : [],
    [word, pool, tuning.options],
  );

  const correct = !!picked && picked === word?.id;
  const points = POINTS - (showHint ? HINT_PENALTY : 0);

  const answer = useCallback(
    (id: string) => {
      if (picked || !word) return;
      setPicked(id);
      const ok = id === word.id;
      answers.current.push({
        wordId: word.id!,
        correct: ok,
        given: ok ? undefined : options.find((o) => o.id === id)?.label,
      });
      if (ok) {
        const s = streak + 1;
        setStreak(s);
        best.current = Math.max(best.current, s);
        setScore((v) => v + points);
      } else {
        setStreak(0);
      }
    },
    [picked, word, options, streak, points],
  );

  const next = useCallback(() => {
    if (index + 1 >= queue.length) {
      if (finished.current) return;
      finished.current = true;
      onFinish({
        answers: answers.current,
        score,
        bestStreak: best.current,
        durationMs: Date.now() - startedAt,
      });
      return;
    }
    setIndex(index + 1);
    setPicked(null);
    setShowHint(false);
  }, [index, queue.length, onFinish, score, startedAt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e)) return;
      const n = Number(e.key);
      if (n >= 1 && n <= options.length) {
        e.preventDefault();
        answer(options[n - 1].id);
      } else if (e.key === "Enter" && picked) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, picked, answer, next]);

  if (!word || !blank) return null;

  return (
    <GameShell
      gameId="fill"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (picked ? 1 : 0)}
      total={queue.length}
      progressLabel={t("shell.question", { current: index + 1, total: queue.length })}
      onExit={onExit}
      right={
        <>
          <StreakPill streak={streak} />
          <StatPill>{t("shell.points", { count: score })}</StatPill>
        </>
      }
    >
      <div className="text-center">
        <h1 className="text-2xl font-bold">{t("fill.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t("fill.help")}</p>
      </div>

      <section
        aria-label={t("fill.sentenceLabel")}
        className="game-tint rounded-3xl border-2 p-6 sm:p-7 flex flex-col gap-4"
      >
        {!!word.partOfSpeech?.length && (
          <div className="flex flex-wrap gap-2">
            {word.partOfSpeech.map((p) => (
              <span key={p} className="text-xs font-medium px-2 py-0.5 rounded-full border bg-background">
                {p}
              </span>
            ))}
          </div>
        )}
        <p className="text-xl sm:text-2xl leading-relaxed sm:leading-10 font-medium">
          {blank.before}
          <span
            className={cn(
              "inline-block min-w-32 px-2.5 mx-0.5 border-b-[3px] rounded-t-md text-center font-bold align-baseline",
              !picked && "border-primary text-transparent select-none",
              picked && correct && "border-green-700 bg-green-100 text-green-900 dark:bg-green-500/15 dark:text-green-200",
              picked && !correct && "border-red-700 bg-green-100 text-green-900 dark:bg-green-500/15 dark:text-green-200",
            )}
          >
            {picked ? blank.answer : "\u00a0"}
            {!picked && <span className="sr-only">{t("fill.blank")}</span>}
          </span>
          {blank.after}
        </p>
        {showHint ? (
          <p className="text-[15px] text-muted-foreground">
            {t("fill.hintShown", { meaning: shortMeaning(word.meaning) })}
          </p>
        ) : (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => setShowHint(true)}
            disabled={!!picked}
          >
            <Lightbulb />
            {t("fill.hint", { points: HINT_PENALTY })}
          </Button>
        )}
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3">
        {options.map((o, i) => {
          const isRight = !!picked && o.id === word.id;
          const isWrong = !!picked && o.id === picked && !correct;
          return (
            <button
              key={o.id}
              type="button"
              disabled={!!picked}
              onClick={() => answer(o.id)}
              className={cn(
                "flex items-center justify-center gap-2.5 min-h-14 px-3.5 py-2.5 rounded-xl border-2 text-[17px] font-medium cursor-pointer disabled:cursor-default break-all",
                isRight
                  ? ANSWER_STATE.correct
                  : isWrong
                    ? ANSWER_STATE.wrong
                    : picked
                      ? ANSWER_STATE.muted
                      : cn(pop(i).tile, pop(i).hover),
              )}
            >
              <KeyHint tone={isRight ? "correct" : isWrong ? "wrong" : undefined} index={i}>{i + 1}</KeyHint>
              {o.label}
            </button>
          );
        })}
      </div>

      {picked && (
        <AnswerFeedback
          correct={correct}
          word={word}
          showExample={false}
          title={
            correct
              ? t("feedback.correct", { points })
              : t("fill.wrong", { given: options.find((o) => o.id === picked)?.label })
          }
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
