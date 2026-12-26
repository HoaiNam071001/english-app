import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { pop } from "../meta";
import { speakWord } from "../speech";
import { GameProps } from "../types";
import { useGameRun } from "../useGameRun";
import { isPlainKey, onlyLetters, shortMeaning, shuffle } from "../utils";
import { AnswerFeedback, GameShell, StatPill, StreakPill } from "./GameShell";

const POINTS = 100;
const MISS_PENALTY = 10;
const ALPHABET = [..."abcdefghijklmnopqrstuvwxyz"];
const VOWELS = "aeiou";

/** Bông hoa, mỗi lần đoán sai rụng 1 cánh. */
const Flower = ({
  petals,
  left,
  happy,
  label,
}: {
  petals: number;
  left: number;
  happy: boolean;
  label: string;
}) => (
  <svg viewBox="0 0 220 260" role="img" aria-label={label} className="h-52 w-auto shrink-0 sm:h-64">
    <path d="M110 120 Q100 190 112 256" fill="none" stroke="#16a34a" strokeWidth="9" strokeLinecap="round" />
    <path d="M107 200 Q60 168 46 200 Q72 224 107 204Z" fill="#22c55e" />
    <path d="M109 222 Q158 188 172 216 Q146 244 110 228Z" fill="#4ade80" />
    {Array.from({ length: petals }, (_, i) => {
      const on = i < left;
      return (
        <g key={i} transform={`rotate(${(i * 360) / petals} 110 100)`}>
          <ellipse
            cx="110"
            cy="50"
            rx={petals > 6 ? 20 : 25}
            ry="38"
            fill={pop(i).hex}
            className="origin-[110px_100px] transition-all duration-500 motion-reduce:transition-none"
            style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateY(-30px) scale(.4)" }}
          />
        </g>
      );
    })}
    <circle cx="110" cy="100" r="32" fill="#fde047" />
    <circle cx="99" cy="95" r="4" fill="#422006" />
    <circle cx="121" cy="95" r="4" fill="#422006" />
    <path
      d={left > 2 || happy ? "M97 108 Q110 122 123 108" : "M98 116 Q110 104 122 116"}
      fill="none"
      stroke="#422006"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </svg>
);

export const HangmanGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { difficulty, tuning } = useDifficulty();
  const { petals } = tuning;
  const run = useGameRun(onFinish);
  const { answer, finish } = run;
  const [queue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  // Mức Dễ: mở sẵn chữ cái đầu
  const [guessed, setGuessed] = useState(() => (difficulty === "easy" ? onlyLetters(queue[0].text)[0] : ""));

  const word = queue[index];
  const letters = onlyLetters(word.text);
  const misses = [...guessed].filter((c) => !letters.includes(c)).length;
  const won = [...letters].every((c) => guessed.includes(c));
  const over = won || misses >= petals;
  const points = POINTS - misses * MISS_PENALTY;

  const guess = useCallback(
    (letter: string) => {
      if (over || guessed.includes(letter)) return;
      const now = guessed + letter;
      setGuessed(now);
      const nowMisses = [...now].filter((c) => !letters.includes(c)).length;
      if ([...letters].every((c) => now.includes(c))) {
        answer(word.id!, true, POINTS - nowMisses * MISS_PENALTY);
        void speakWord(word);
      } else if (nowMisses >= petals) {
        const given = [...word.text].map((c) => (/[a-z]/i.test(c) && !now.includes(c.toLowerCase()) ? "_" : c));
        answer(word.id!, false, 0, given.join(""));
        void speakWord(word);
      }
    },
    [over, guessed, letters, answer, word, petals],
  );

  const next = useCallback(() => {
    if (index + 1 >= queue.length) return finish();
    setIndex(index + 1);
    setGuessed(difficulty === "easy" ? onlyLetters(queue[index + 1].text)[0] : "");
  }, [index, queue, finish, difficulty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e)) return;
      if (/^[a-z]$/i.test(e.key)) guess(e.key.toLowerCase());
      else if (e.key === "Enter" && over) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guess, next, over]);

  return (
    <GameShell
      gameId="hangman"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (over ? 1 : 0)}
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
      <div className="game-tint flex flex-col items-center gap-5 rounded-3xl border p-5 sm:flex-row sm:p-7">
        <Flower
          petals={petals}
          left={petals - misses}
          happy={won}
          label={t("hangman.petals", { count: Math.max(0, petals - misses) })}
        />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-5 text-center">
          <div>
            <h1 className="text-[13px] text-muted-foreground">{t("hangman.title")}</h1>
            <div className="mt-1 text-2xl font-bold break-words sm:text-3xl">{shortMeaning(word.meaning)}</div>
            {word.partOfSpeech?.[0] && (
              <div className="mt-1 text-sm text-muted-foreground">{word.partOfSpeech[0]}</div>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {[...word.text.trim()].map((ch, i) => {
              if (!/[a-z]/i.test(ch)) {
                return (
                  <span key={i} className="w-3 text-2xl font-bold">
                    {ch}
                  </span>
                );
              }
              const known = guessed.includes(ch.toLowerCase());
              return (
                <span
                  key={i}
                  className={cn(
                    "flex h-12 w-9 items-center justify-center rounded-lg border-2 bg-card text-2xl font-bold sm:h-14 sm:w-11",
                    known && cn("game-pop", pop(i).tile),
                    !known && over && "border-red-400 text-red-700 dark:text-red-300",
                    !known && !over && "border-dashed",
                  )}
                >
                  {known || over ? ch : <span className="sr-only">_</span>}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {over ? (
        <AnswerFeedback
          correct={won}
          word={word}
          title={won ? t("feedback.correct", { points }) : t("hangman.lost", { word: word.text })}
          action={
            <Button size="lg" onClick={next}>
              {t("feedback.next")}
            </Button>
          }
        />
      ) : (
        <>
          <div role="group" aria-label={t("hangman.keyboard")} className="flex flex-wrap justify-center gap-2">
            {ALPHABET.map((c) => {
              const used = guessed.includes(c);
              const hit = used && letters.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  disabled={used}
                  onClick={() => guess(c)}
                  className={cn(
                    "h-12 w-11 rounded-xl border-2 text-lg font-bold uppercase transition-transform motion-reduce:transition-none",
                    !used && "cursor-pointer hover:-translate-y-0.5",
                    !used && (VOWELS.includes(c) ? cn(pop(3).tile, pop(3).hover) : cn(pop(0).tile, pop(0).hover)),
                    hit && "border-green-500 bg-green-600 text-white dark:bg-green-700",
                    used && !hit && "border-transparent bg-muted text-muted-foreground line-through",
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <p className="text-center text-[13px] text-muted-foreground">{t("hangman.help")}</p>
        </>
      )}
    </GameShell>
  );
};
