import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { pop } from "../meta";
import { GameAnswer, GameProps } from "../types";
import { isPlainKey, shortMeaning, shuffle } from "../utils";
import {
  AnswerFeedback,
  GameShell,
  StatPill,
  StreakPill,
  TimerPill,
} from "./GameShell";

const POINTS = 80;
const HINT_PENALTY = 15;

const isLetter = (ch: string) => /[a-z]/i.test(ch);

/** Xáo chữ, cố tránh trả về đúng thứ tự gốc. */
const scrambleLetters = (word: VocabularyItem) => {
  const letters = [...word.text.trim()].filter(isLetter).map((c) => c.toLowerCase());
  let out = shuffle(letters);
  for (let i = 0; i < 5 && out.join("") === letters.join("") && letters.length > 1; i++) {
    out = shuffle(letters);
  }
  return out;
};

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";
const randomLetters = (count: number) =>
  Array.from({ length: count }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);

export const ScrambleGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { difficulty, tuning } = useDifficulty();
  const [queue] = useState(() => shuffle(words));
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  /** Đã xếp sai ít nhất 1 lần ở câu này -> câu này tính là sai. */
  const [failed, setFailed] = useState(false);
  const [firstWrong, setFirstWrong] = useState<string>();

  const [startedAt] = useState(() => Date.now());
  const answers = useRef<GameAnswer[]>([]);
  const best = useRef(0);
  const finished = useRef(false);

  const word = queue[index];
  const chars = useMemo(() => [...(word?.text.trim() ?? "")], [word]);
  const answerLetters = useMemo(
    () => chars.filter(isLetter).map((c) => c.toLowerCase()),
    [chars],
  );
  const tiles = useMemo(() => {
    if (!word) return [];
    const letters = scrambleLetters(word);
    // Mức Khó: trộn thêm vài chữ thừa
    return tuning.decoys ? shuffle([...letters, ...randomLetters(tuning.decoys)]) : letters;
  }, [word, tuning.decoys]);

  const built = placed.map((i) => tiles[i]).join("");
  const full = placed.length === answerLetters.length;
  const right = full && built === answerLetters.join("");

  useEffect(() => {
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const record = useCallback(
    (correct: boolean, given?: string) => {
      answers.current.push({ wordId: word.id!, correct, given });
    },
    [word],
  );

  // Xếp đủ chữ: đúng thì ghi điểm, sai thì đánh dấu từ này là chưa chắc
  useEffect(() => {
    if (!full || solved) return;
    if (right) {
      setSolved(true);
      record(!failed, failed ? firstWrong : undefined);
      if (!failed) {
        const s = streak + 1;
        setStreak(s);
        best.current = Math.max(best.current, s);
        setScore((v) => v + Math.max(20, POINTS - hints * HINT_PENALTY));
      }
    } else if (!failed) {
      setFailed(true);
      setFirstWrong(built);
      setStreak(0);
    }
  }, [full, right, solved, failed, firstWrong, built, hints, streak, record]);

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
    setFailed(false);
    setFirstWrong(undefined);
    setIndex(index + 1);
    setPlaced([]);
    setHints(0);
    setSolved(false);
  }, [index, queue.length, onFinish, score, startedAt]);

  const skip = () => {
    if (!solved) record(false, firstWrong ?? (built || undefined));
    setStreak(0);
    next();
  };

  const pickTile = useCallback(
    (i: number) => {
      if (solved || placed.includes(i) || placed.length >= answerLetters.length) return;
      setPlaced((p) => [...p, i]);
    },
    [solved, placed, answerLetters.length],
  );

  /** Gợi ý: bỏ các chữ đặt sai từ cuối lên, rồi đặt đúng chữ tiếp theo. */
  const hint = () => {
    if (solved) return;
    let keep = 0;
    while (keep < placed.length && tiles[placed[keep]] === answerLetters[keep]) keep++;
    const kept = placed.slice(0, keep);
    const want = answerLetters[keep];
    const tile = tiles.findIndex((c, i) => c === want && !kept.includes(i));
    if (tile < 0) return;
    setPlaced([...kept, tile]);
    setHints((h) => h + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPlainKey(e)) return;
      if (e.key === "Enter" && solved) {
        e.preventDefault();
        next();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        if (!solved) setPlaced((p) => p.slice(0, -1));
      } else if (/^[a-z]$/i.test(e.key)) {
        const i = tiles.findIndex((c, k) => c === e.key.toLowerCase() && !placed.includes(k));
        if (i >= 0) pickTile(i);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tiles, placed, solved, next, pickTile]);

  // Auto sang câu sau khi xếp đúng
  useEffect(() => {
    if (!solved) return;
    const id = setTimeout(next, 1500);
    return () => clearTimeout(id);
  }, [solved, next]);

  if (!word) return null;

  // Vị trí ô chữ cái trong chuỗi gốc (bỏ qua khoảng trắng, gạch nối…)
  let letterPos = -1;

  return (
    <GameShell
      gameId="scramble"
      subtitle={t("shell.wordsCount", { count: words.length })}
      current={index + (solved ? 1 : 0)}
      total={queue.length}
      progressLabel={t("shell.question", { current: index + 1, total: queue.length })}
      onExit={onExit}
      right={
        <>
          <TimerPill ms={elapsed} />
          <StreakPill streak={streak} />
          <StatPill>{t("shell.points", { count: score })}</StatPill>
        </>
      }
    >
      <section
        aria-label={t("scramble.clueLabel")}
        className="self-center w-full max-w-md rounded-3xl p-6 text-center game-panel shadow-lg"
      >
        <div className="text-[13px] font-medium">{t("scramble.title")}</div>
        <div className="text-[28px] leading-9 font-bold mt-1.5 break-words">
          {shortMeaning(word.meaning)}
        </div>
        <div className="text-[13px] mt-1.5">
          {word.partOfSpeech?.[0] ? `${word.partOfSpeech[0]} · ` : ""}
          {t("scramble.letters", { count: answerLetters.length })}
          {difficulty === "easy" && ` · ${t("scramble.startsWith", { letter: answerLetters[0].toUpperCase() })}`}
          {difficulty === "hard" && ` · ${t("scramble.decoys", { count: tuning.decoys })}`}
        </div>
      </section>

      <div role="group" aria-label={t("scramble.slotsLabel")} className="flex flex-wrap justify-center gap-2">
        {chars.map((ch, i) => {
          if (!isLetter(ch)) {
            return (
              <span key={i} className="w-4 h-15 flex items-center justify-center text-2xl font-bold text-muted-foreground">
                {ch === " " ? "" : ch}
              </span>
            );
          }
          letterPos += 1;
          const k = letterPos;
          const tileIdx = placed[k];
          const has = tileIdx !== undefined;
          return (
            <button
              key={i}
              type="button"
              disabled={!has || solved}
              onClick={() => setPlaced((p) => p.filter((_, j) => j !== k))}
              aria-label={has ? t("scramble.returnLetter", { letter: tiles[tileIdx] }) : t("scramble.emptySlot", { n: k + 1 })}
              className={cn(
                "w-11 h-14 sm:w-13 sm:h-15 rounded-lg border-2 text-2xl font-bold cursor-pointer disabled:cursor-default",
                full && right && "border-green-300 bg-green-100 text-green-900 dark:border-green-500/40 dark:bg-green-500/15 dark:text-green-200",
                full && !right && "border-red-300 bg-red-100 text-red-900 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200",
                !full && has && pop(tileIdx).tile,
                !has && "border-dashed bg-background",
              )}
            >
              {has ? tiles[tileIdx] : ""}
            </button>
          );
        })}
      </div>

      {full && !right && (
        <p role="status" className="text-center text-sm font-semibold text-red-700 dark:text-red-300">
          {t("scramble.wrong")}
        </p>
      )}

      <div
        role="group"
        aria-label={t("scramble.tilesLabel")}
        className="self-center w-full max-w-xl flex flex-wrap justify-center gap-2.5 p-5 rounded-3xl border game-tint"
      >
        {tiles.map((ch, i) => {
          const used = placed.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={used || solved}
              onClick={() => pickTile(i)}
              className={cn(
                "size-13 rounded-xl border-2 text-[22px] font-bold transition-transform motion-reduce:transition-none",
                used
                  ? "bg-muted text-muted-foreground/50 border-transparent"
                  : cn("shadow-xs cursor-pointer hover:-translate-y-0.5", pop(i).tile, pop(i).hover),
              )}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <Button variant="outline" size="lg" onClick={() => setPlaced([])} disabled={solved || !placed.length}>
          {t("scramble.clear")}
        </Button>
        <Button variant="outline" size="lg" onClick={hint} disabled={solved}>
          {t("scramble.hint", { points: HINT_PENALTY })}
        </Button>
        <Button size="lg" onClick={solved ? next : skip}>
          {solved ? t("feedback.next") : t("scramble.skip")}
        </Button>
      </div>

      {solved ? (
        <AnswerFeedback
          correct={!failed}
          word={word}
          title={
            failed
              ? t("scramble.solvedAfterMiss")
              : t("feedback.correct", { points: Math.max(20, POINTS - hints * HINT_PENALTY) })
          }
        />
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">{t("scramble.help")}</p>
      )}
    </GameShell>
  );
};
