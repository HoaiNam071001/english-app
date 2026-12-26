import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccentType } from "@/types";
import { Lightbulb, Volume2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { GameAnswer, GameProps } from "../types";
import { speakWord } from "../speech";
import { norm, shortMeaning, shuffle } from "../utils";
import {
  AnswerFeedback,
  GameShell,
  StatPill,
  StreakPill,
} from "./GameShell";

const HINT_PENALTY = 10;
const POINTS = 60;

export const ListenGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { difficulty } = useDifficulty();
  const [queue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const [accent, setAccent] = useState<AccentType>(AccentType.US);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const [startedAt] = useState(() => Date.now());
  const answers = useRef<GameAnswer[]>([]);
  const best = useRef(0);
  const finished = useRef(false);

  const word = queue[index];
  const target = word?.text.trim() ?? "";

  const play = useCallback(
    (rate = 1) => word && speakWord(word, accent, rate),
    [word, accent],
  );

  // Câu mới: đọc luôn và đưa con trỏ vào ô gõ
  useEffect(() => {
    play();
    inputRef.current?.focus();
    // chỉ chạy khi đổi câu, không đọc lại khi đổi giọng
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const check = () => {
    if (result !== null || !typed.trim()) return;
    const ok = norm(typed) === norm(target);
    setResult(ok);
    answers.current.push({
      wordId: word.id!,
      correct: ok,
      given: ok ? undefined : typed.trim(),
    });
    if (ok) {
      const s = streak + 1;
      setStreak(s);
      best.current = Math.max(best.current, s);
      setScore((v) => v + Math.max(10, POINTS - hints * HINT_PENALTY));
    } else {
      setStreak(0);
    }
  };

  const next = () => {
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
    setTyped("");
    setHints(0);
    setResult(null);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (result === null) check();
    else next();
  };

  /** Gợi ý: giữ phần gõ đúng từ đầu và mở thêm 1 chữ. */
  const hint = () => {
    if (result !== null) return;
    let ok = 0;
    while (ok < typed.length && typed[ok].toLowerCase() === target[ok]?.toLowerCase()) ok++;
    if (ok >= target.length) return;
    setTyped(target.slice(0, ok + 1));
    setHints((h) => h + 1);
    inputRef.current?.focus();
  };

  if (!word) return null;
  const letters = target.replace(/[^a-z]/gi, "").length;

  return (
    <GameShell
      gameId="listen"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (result !== null ? 1 : 0)}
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
        <h1 className="text-2xl font-bold">{t("listen.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {/* Dễ: cho biết nghĩa; Khó: không gợi ý gì, chỉ nghe */}
          {difficulty === "hard" ? t("listen.noClue") : t("listen.clue", { count: letters })}
          {difficulty !== "hard" && word.partOfSpeech?.[0] && ` · ${word.partOfSpeech[0]}`}
          {difficulty === "easy" && ` · ${shortMeaning(word.meaning)}`}
        </p>
      </div>

      <div className="flex items-center justify-center gap-4">
        <Button
          variant="outline"
          className="size-13 rounded-full text-[13px] font-semibold"
          onClick={() => play(0.7)}
          aria-label={t("listen.slow")}
        >
          0.7×
        </Button>
        <button
          type="button"
          onClick={() => play()}
          aria-label={t("listen.play")}
          className="game-panel size-26 rounded-full flex items-center justify-center cursor-pointer shadow-lg hover:brightness-110 active:scale-95 transition motion-reduce:transition-none"
        >
          <Volume2 className="size-11" />
        </button>
        <div role="group" aria-label={t("listen.accent")} className="flex flex-col gap-1">
          {[AccentType.US, AccentType.UK].map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={accent === a}
              onClick={() => {
                setAccent(a);
                speakWord(word, a);
              }}
              className={cn(
                "min-h-8 px-2.5 rounded-full border text-xs font-semibold uppercase cursor-pointer",
                accent === a
                  ? "game-solid border-transparent"
                  : "bg-background text-muted-foreground",
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          "flex flex-wrap justify-center gap-2",
          difficulty === "hard" && result === null && "hidden",
        )}
      >
        {[...target].map((ch, i) => {
          if (ch === " ") return <span key={i} className="w-3" />;
          // Trả lời sai: hiện đáp án đúng bằng 1 màu trung tính, không so với chữ đã gõ
          const reveal = result === false;
          const typedCh = reveal ? undefined : typed[i];
          const ok = typedCh && typedCh.toLowerCase() === ch.toLowerCase();
          return (
            <span
              key={i}
              className={cn(
                "w-10 h-12 sm:w-11 sm:h-13 rounded-lg border-[1.5px] flex items-center justify-center text-xl font-bold",
                reveal && "border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-200",
                !reveal && !typedCh && "bg-muted/50",
                typedCh && ok && "border-green-300 bg-green-100 text-green-900 dark:border-green-500/40 dark:bg-green-500/15 dark:text-green-200",
                typedCh && !ok && "border-red-300 bg-red-100 text-red-900 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200",
              )}
            >
              {reveal ? ch : (typedCh ?? "")}
            </span>
          );
        })}
      </div>

      <form onSubmit={onSubmit} className="w-full max-w-md mx-auto flex flex-col gap-3">
        <label htmlFor="listen-answer" className="sr-only">
          {t("listen.inputLabel")}
        </label>
        <input
          id="listen-answer"
          ref={inputRef}
          value={typed}
          onChange={(e) => setTyped(e.target.value.slice(0, target.length + 4))}
          readOnly={result !== null}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={t("listen.placeholder")}
          className="h-13 w-full rounded-md border-[1.5px] border-input bg-transparent px-4 text-xl text-center tracking-wide outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <div className="flex gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="flex-1"
            onClick={hint}
            disabled={result !== null}
          >
            <Lightbulb />
            {t("listen.hint", { points: HINT_PENALTY })}
          </Button>
          <Button type="submit" size="lg" className="flex-1">
            {result === null ? t("listen.check") : t("feedback.next")}
          </Button>
        </div>
      </form>

      {result !== null && (
        <AnswerFeedback
          correct={result}
          word={word}
          title={
            result
              ? t("feedback.correct", {
                  points: Math.max(10, POINTS - hints * HINT_PENALTY),
                })
              : t("listen.wrong", { word: target })
          }
        />
      )}
    </GameShell>
  );
};
