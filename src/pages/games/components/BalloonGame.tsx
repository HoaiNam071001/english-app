import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CSSProperties, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { pop } from "../meta";
import { speakWord } from "../speech";
import { GameProps } from "../types";
import { useGameRun } from "../useGameRun";
import { isPlainKey, pickDistractors, shortMeaning, shuffle } from "../utils";
import { AnswerFeedback, GameShell, StatPill, StreakPill } from "./GameShell";

const POINTS = 80;
const SLOWEST = 13;
const FASTEST = 7.5;
/** Chênh lệch tốc độ giữa 4 quả bóng để chúng bay so le. */
const LANE_PACE = [1, 0.86, 1.1, 0.93];
const ESCAPED = "escaped";

const Balloon = ({ color, popped }: { color: string; popped: boolean }) => (
  <svg viewBox="0 0 100 128" aria-hidden="true" className={cn("w-full", popped && "game-pop")}>
    {popped ? (
      <g stroke={color} strokeWidth="8" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={50 + Math.cos(a) * 20}
              y1={52 + Math.sin(a) * 20}
              x2={50 + Math.cos(a) * 42}
              y2={52 + Math.sin(a) * 42}
            />
          );
        })}
      </g>
    ) : (
      <>
        <path d="M50 106 q-9 8 0 14 t0 8" fill="none" stroke="#fff" strokeWidth="2.5" />
        <path d="M43 108 L57 108 L50 98Z" fill={color} />
        <path d="M50 4 C78 4 92 26 92 50 C92 78 66 100 50 102 C34 100 8 78 8 50 C8 26 22 4 50 4Z" fill={color} />
        <ellipse cx="32" cy="32" rx="9" ry="15" fill="#fff" opacity="0.55" transform="rotate(28 32 32)" />
      </>
    )}
  </svg>
);

export const BalloonGame = ({ words, pool, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const run = useGameRun(onFinish);
  const { answer, finish, streak } = run;
  const [queue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  // Chốt tốc độ theo từng câu, càng đúng liên tiếp bóng bay càng nhanh
  const [pace, setPace] = useState(SLOWEST);

  const word = queue[index];
  const options = useMemo(
    () => shuffle([word, ...pickDistractors(word, pool, 3, (w) => w.text)]),
    [word, pool],
  );
  const correct = picked === word.id;

  const shoot = useCallback(
    (id: string) => {
      if (picked) return;
      setPicked(id);
      const ok = id === word.id;
      answer(word.id!, ok, POINTS, options.find((o) => o.id === id)?.text);
      void speakWord(word);
    },
    [picked, word, options, answer],
  );

  const next = useCallback(() => {
    if (index + 1 >= queue.length) return finish();
    setPace(Math.max(FASTEST, SLOWEST - streak * 0.6));
    setPicked(null);
    setIndex(index + 1);
  }, [index, queue.length, finish, streak]);

  useEffect(() => {
    if (!correct) return;
    const id = setTimeout(next, 1300);
    return () => clearTimeout(id);
  }, [correct, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e)) return;
      const option = options[Number(e.key) - 1];
      if (option) shoot(option.id!);
      else if (e.key === "Enter" && picked) next();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, picked, shoot, next]);

  return (
    <GameShell
      gameId="balloon"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (picked ? 1 : 0)}
      total={queue.length}
      progressLabel={t("shell.question", { current: index + 1, total: queue.length })}
      onExit={onExit}
      right={
        <>
          <StreakPill streak={streak} />
          <StatPill>{t("shell.points", { count: run.score })}</StatPill>
        </>
      }
    >
      <section
        aria-label={t("shell.questionLabel")}
        className="relative h-[min(30rem,66dvh)] overflow-hidden rounded-3xl bg-linear-to-b from-sky-500 via-sky-300 to-amber-100 shadow-inner dark:from-indigo-950 dark:via-indigo-700 dark:to-pink-400"
      >
        <svg viewBox="0 0 800 480" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 size-full">
          <circle cx="690" cy="90" r="42" fill="#fff3b0" />
          <g fill="#fff" opacity="0.65">
            <ellipse cx="140" cy="130" rx="70" ry="22" />
            <circle cx="120" cy="115" r="26" />
            <circle cx="160" cy="108" r="32" />
            <ellipse cx="560" cy="210" rx="60" ry="18" />
            <circle cx="575" cy="196" r="26" />
          </g>
          <path d="M0 420 Q200 340 420 410 T800 390 V480 H0Z" fill="#4ade80" />
          <path d="M0 450 Q240 390 480 446 T800 432 V480 H0Z" fill="#16a34a" />
        </svg>

        <div className="absolute inset-0 grid grid-cols-4 gap-1 px-2 sm:gap-4 sm:px-6">
          {options.map((o, i) => {
            const isRight = o.id === word.id;
            const popped = picked === o.id;
            return (
              <div
                key={`${index}-${o.id}`}
                data-paused={!!picked}
                onAnimationEnd={(e) => {
                  if (e.animationName === "balloon-rise" && isRight) shoot(ESCAPED);
                }}
                style={
                  {
                    "--rise": `${(pace * LANE_PACE[i]) / tuning.speed}s`,
                    "--rest": `${22 + (i % 2) * 16}%`,
                  } as CSSProperties
                }
                className="balloon-lane pointer-events-none h-full"
              >
                <button
                  type="button"
                  disabled={!!picked}
                  onClick={() => shoot(o.id!)}
                  className={cn(
                    "pointer-events-auto mx-auto flex w-full max-w-32 cursor-pointer flex-col items-center disabled:cursor-default",
                    picked && !popped && !isRight && "opacity-35",
                  )}
                >
                  <span className="relative w-3/4 sm:w-full">
                    <Balloon color={pop(i).hex} popped={popped} />
                    {!popped && (
                      <span className="absolute inset-x-0 top-[28%] text-center text-xl font-extrabold text-slate-900 sm:text-2xl">
                        {i + 1}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "max-w-full rounded-lg bg-white px-2 py-1 text-center text-[13px] leading-tight font-bold text-slate-900 shadow [overflow-wrap:anywhere] sm:px-3 sm:text-base",
                      picked && isRight && "bg-green-700 text-white",
                      popped && !isRight && "bg-red-700 text-white",
                    )}
                  >
                    {o.text}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        <div className="absolute inset-x-0 top-0 flex justify-center p-3">
          <div className="game-panel max-w-lg rounded-2xl px-6 py-3 text-center shadow-lg">
            <div className="text-xs font-medium">{t("balloon.ask")}</div>
            <div className="text-2xl font-bold break-words">{shortMeaning(word.meaning)}</div>
          </div>
        </div>
      </section>

      {picked ? (
        <AnswerFeedback
          correct={correct}
          word={word}
          title={
            correct
              ? t("feedback.correct", { points: POINTS })
              : t(picked === ESCAPED ? "balloon.escaped" : "feedback.wrongRetry")
          }
          action={
            !correct && (
              <Button size="lg" onClick={next}>
                {t("feedback.next")}
              </Button>
            )
          }
        />
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">{t("balloon.keys")}</p>
      )}
    </GameShell>
  );
};
