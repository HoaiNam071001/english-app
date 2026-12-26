import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { Heart } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { ANSWER_STATE, pop } from "../meta";
import { GameAnswer, GameProps } from "../types";
import { speakWord } from "../speech";
import {
  isPlainKey,
  phoneticText,
  pickDistractors,
  shortMeaning,
  shuffle,
} from "../utils";
import {
  AnswerFeedback,
  GameShell,
  KeyHint,
  SpeakButton,
  StatPill,
  StreakPill,
  TimerPill,
} from "./GameShell";

type QuizMode = "en" | "vi" | "img";

const CHALLENGE_MS = 60_000;

interface Question {
  word: VocabularyItem;
  mode: QuizMode;
  options: { id: string; label: string }[];
}

const makeQuestion = (
  word: VocabularyItem,
  mode: QuizMode,
  pool: VocabularyItem[],
  optionCount: number,
): Question => {
  const m: QuizMode = mode === "img" && !word.imageUrl ? "en" : mode;
  const label = (w: VocabularyItem) =>
    m === "vi" ? w.text : shortMeaning(w.meaning);
  const options = shuffle([word, ...pickDistractors(word, pool, optionCount - 1, label)]).map(
    (w) => ({ id: w.id!, label: label(w) }),
  );
  return { word, mode: m, options };
};

export const QuizGame = ({
  words,
  pool,
  onFinish,
  onExit,
  challenge = false,
}: GameProps & { challenge?: boolean }) => {
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const hasImages = words.some((w) => w.imageUrl);
  const [mode, setMode] = useState<QuizMode>("en");
  const [queue, setQueue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(tuning.lives);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  /** Hạt giống để thử thách đổi chiều hỏi theo từng câu mà vẫn giữ render thuần. */
  const [seed] = useState(() => Math.floor(Math.random() * 3));
  const answers = useRef<GameAnswer[]>([]);
  const best = useRef(0);
  const finished = useRef(false);

  const word = queue[index];
  // Thử thách: đổi chiều hỏi ngẫu nhiên mỗi câu
  const question = useMemo(() => {
    if (!word) return null;
    const m: QuizMode = challenge
      ? (["en", "vi", word.imageUrl ? "img" : "en"] as QuizMode[])[
          (index * 2 + seed) % 3
        ]
      : mode;
    return makeQuestion(word, m, pool, tuning.options);
  }, [word, index, seed, mode, pool, challenge, tuning.options]);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onFinish({
      answers: answers.current,
      score,
      bestStreak: best.current,
      durationMs: Date.now() - startedAt,
    });
  }, [onFinish, score, startedAt]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), challenge ? 250 : 1000);
    return () => clearInterval(id);
  }, [challenge]);

  const elapsed = now - startedAt;
  const timeLeft = Math.max(0, CHALLENGE_MS - elapsed);

  useEffect(() => {
    if (challenge && (timeLeft <= 0 || lives <= 0)) finish();
  }, [challenge, timeLeft, lives, finish]);

  const next = useCallback(() => {
    if (finished.current) return;
    setPicked(null);
    if (index + 1 < queue.length) {
      setIndex(index + 1);
    } else if (challenge) {
      // hết từ thì xáo lại và chơi tiếp tới khi hết giờ
      setQueue((q) => [...q, ...shuffle(words)]);
      setIndex(index + 1);
    } else {
      finish();
    }
  }, [index, queue.length, challenge, words, finish]);

  const answer = useCallback(
    (optionId: string) => {
      if (!question || picked) return;
      setPicked(optionId);
      const correct = optionId === question.word.id;
      const given = question.options.find((o) => o.id === optionId)?.label;
      answers.current.push({
        wordId: question.word.id!,
        correct,
        given: correct ? undefined : given,
      });
      if (correct) {
        const s = streak + 1;
        setStreak(s);
        best.current = Math.max(best.current, s);
        setScore((v) => v + 100 + (s - 1) * 20);
      } else {
        setStreak(0);
        if (challenge) setLives((l) => l - 1);
      }
    },
    [question, picked, streak, challenge],
  );

  const correct = !!picked && picked === question?.word.id;

  // Đúng thì tự sang câu sau; thử thách thì sai cũng tự sang
  useEffect(() => {
    if (!picked || (!correct && !challenge)) return;
    const id = setTimeout(next, correct ? 900 : 1300);
    return () => clearTimeout(id);
  }, [picked, correct, challenge, next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e) || !question) return;
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) {
        e.preventDefault();
        answer(question.options[n - 1].id);
      } else if (e.key === "Enter" && picked) {
        e.preventDefault();
        next();
      } else if (e.key === " ") {
        e.preventDefault();
        speakWord(question.word);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, picked, answer, next]);

  if (!question) return null;
  const w = question.word;
  const ipa = phoneticText(w);

  const ask = {
    en: t("quiz.askMeaning"),
    vi: t("quiz.askWord"),
    img: t("quiz.askImage"),
  }[question.mode];

  return (
    <GameShell
      gameId={challenge ? "challenge" : "quiz"}
      subtitle={
        challenge
          ? t("challenge.subtitle")
          : t("shell.wordsCount", { count: words.length })
      }
      current={challenge ? Math.round(timeLeft / 1000) : index + (picked ? 1 : 0)}
      total={challenge ? CHALLENGE_MS / 1000 : queue.length}
      progressLabel={
        challenge
          ? t("challenge.timeLeft", { seconds: Math.ceil(timeLeft / 1000) })
          : t("shell.question", { current: index + 1, total: queue.length })
      }
      onExit={onExit}
      right={
        <>
          {challenge ? (
            <StatPill tone="danger">
              {Array.from({ length: tuning.lives }).map((_, i) => (
                <Heart
                  key={i}
                  className={cn(i < lives ? "fill-current" : "opacity-30")}
                />
              ))}
              <span className="sr-only">
                {t("challenge.lives", { count: lives })}
              </span>
            </StatPill>
          ) : (
            <TimerPill ms={elapsed} />
          )}
          <StreakPill streak={streak} />
          <StatPill>{t("shell.points", { count: score })}</StatPill>
        </>
      }
    >
      {!challenge && (
        <div
          role="group"
          aria-label={t("quiz.modeLabel")}
          className="self-center flex gap-1 p-1 rounded-lg bg-muted"
        >
          {(["en", "vi", "img"] as QuizMode[]).map((m) => (
            <button
              key={m}
              type="button"
              disabled={!!picked || (m === "img" && !hasImages)}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setPicked(null);
              }}
              className={cn(
                "px-3.5 min-h-9 rounded-md text-[13px] font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
                mode === m
                  ? "bg-background text-foreground font-semibold shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title={m === "img" && !hasImages ? t("quiz.noImages") : undefined}
            >
              {t(`quiz.mode.${m}`)}
            </button>
          ))}
        </div>
      )}

      <section
        aria-label={t("shell.questionLabel")}
        className="game-tint rounded-3xl border-2 px-6 py-7 flex flex-col items-center gap-2.5 text-center"
      >
        {question.mode === "img" && w.imageUrl && (
          <img
            src={w.imageUrl}
            alt=""
            className="w-56 aspect-[4/3] object-cover rounded-lg border"
          />
        )}
        <div className="text-[13px] text-muted-foreground">{ask}</div>
        {question.mode !== "img" && (
          <div className="text-4xl leading-tight font-bold break-words max-w-full">
            {question.mode === "vi" ? shortMeaning(w.meaning) : w.text}
          </div>
        )}
        {question.mode === "en" && (
          <div className="flex items-center gap-2.5">
            {ipa && <span className="text-sm text-muted-foreground">{ipa}</span>}
            {w.partOfSpeech?.[0] && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full border">
                {w.partOfSpeech[0]}
              </span>
            )}
            <SpeakButton word={w} />
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {question.options.map((o, i) => {
          const isRight = !!picked && o.id === w.id;
          const isWrong = !!picked && o.id === picked && !correct;
          return (
            <button
              key={o.id}
              type="button"
              disabled={!!picked}
              onClick={() => answer(o.id)}
              className={cn(
                "flex items-center gap-3.5 min-h-16 sm:last:odd:col-span-2 px-4 py-3 rounded-xl border-2 text-left text-base font-medium cursor-pointer disabled:cursor-default transition-colors motion-reduce:transition-none",
                isRight
                  ? ANSWER_STATE.correct
                  : isWrong
                    ? ANSWER_STATE.wrong
                    : picked
                      ? ANSWER_STATE.muted
                      : cn(pop(i).tile, pop(i).hover),
              )}
            >
              <KeyHint tone={isRight ? "correct" : isWrong ? "wrong" : undefined} index={i}>
                {i + 1}
              </KeyHint>
              <span className="flex-1 break-words">{o.label}</span>
            </button>
          );
        })}
      </div>

      {picked ? (
        <AnswerFeedback
          correct={correct}
          word={w}
          title={
            correct
              ? t("feedback.correct", { points: 100 + (streak - 1) * 20 })
              : t("feedback.wrongRetry")
          }
          action={
            !correct &&
            !challenge && (
              <Button size="lg" onClick={next}>
                {t("feedback.next")}
              </Button>
            )
          }
        />
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">
          {t("quiz.keys")}
        </p>
      )}
    </GameShell>
  );
};
