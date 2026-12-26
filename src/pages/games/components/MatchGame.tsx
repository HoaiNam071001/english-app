import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { ANSWER_STATE, pop } from "../meta";
import { GameProps } from "../types";
import { evenChunks, shortMeaning, shuffle } from "../utils";
import { GameShell, StatPill, TimerPill } from "./GameShell";

const RIGHT_KEYS = "ABCDEFGH";

export const MatchGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const rounds = useMemo(() => evenChunks(shuffle(words), tuning.pairs), [words, tuning.pairs]);
  const [round, setRound] = useState(0);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [misses, setMisses] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const [startedAt] = useState(() => Date.now());
  const missed = useRef(new Map<string, string>());
  const streak = useRef({ now: 0, best: 0, score: 0 });
  const finished = useRef(false);

  const roundWords = useMemo(() => rounds[round] ?? [], [rounds, round]);
  const leftOrder = useMemo(() => shuffle(roundWords), [roundWords]);
  const rightOrder = useMemo(() => shuffle(roundWords), [roundWords]);
  const doneBefore = rounds.slice(0, round).reduce((n, r) => n + r.length, 0);

  useEffect(() => {
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  // Cặp sai: tô đỏ một lúc rồi bỏ chọn
  useEffect(() => {
    if (!wrongPair) return;
    const id = setTimeout(() => setWrongPair(null), 700);
    return () => clearTimeout(id);
  }, [wrongPair]);

  // Ghép xong vòng -> sang vòng sau, hết vòng -> kết thúc
  useEffect(() => {
    if (!roundWords.length || matched.length < roundWords.length) return;
    const id = setTimeout(() => {
      if (round + 1 < rounds.length) {
        setRound(round + 1);
        setMatched([]);
        return;
      }
      if (finished.current) return;
      finished.current = true;
      onFinish({
        answers: words.map((w) => ({
          wordId: w.id!,
          correct: !missed.current.has(w.id!),
          given: missed.current.get(w.id!),
        })),
        score: streak.current.score,
        bestStreak: streak.current.best,
        durationMs: Date.now() - startedAt,
      });
    }, 600);
    return () => clearTimeout(id);
  }, [matched, roundWords.length, round, rounds.length, words, onFinish, startedAt]);

  const tryPair = (l: string | null, r: string | null) => {
    if (!l || !r) return;
    setLeft(null);
    setRight(null);
    const s = streak.current;
    if (l === r) {
      setMatched((m) => [...m, l]);
      s.now += 1;
      s.best = Math.max(s.best, s.now);
      s.score += missed.current.has(l) ? 30 : 50 + Math.min(s.now, 5) * 10;
    } else {
      const rw = roundWords.find((w) => w.id === r)!;
      if (!missed.current.has(l)) missed.current.set(l, shortMeaning(rw.meaning));
      s.now = 0;
      setMisses((n) => n + 1);
      setWrongPair([l, r]);
    }
  };

  const tileClass = (id: string, side: "l" | "r") => {
    // Mỗi cặp đã ghép mang một màu riêng ở cả hai cột
    if (matched.includes(id)) return cn("game-pop", pop(matched.indexOf(id)).tile);
    if (wrongPair && wrongPair[side === "l" ? 0 : 1] === id) return cn("game-shake", ANSWER_STATE.wrong);
    if ((side === "l" ? left : right) === id) return ANSWER_STATE.selected;
    return "border-border bg-card hover:border-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/10";
  };

  const total = words.length;
  const done = doneBefore + matched.length;

  return (
    <GameShell
      gameId="match"
      subtitle={t("match.round", { current: round + 1, total: rounds.length })}
      current={done}
      total={total}
      progressLabel={t("match.progress", { done, total })}
      onExit={onExit}
      right={
        <>
          <TimerPill ms={elapsed} />
          <StatPill tone={misses ? "danger" : "muted"}>
            {t("match.misses", { count: misses })}
          </StatPill>
        </>
      }
    >
      <div className="text-center">
        <h1 className="text-2xl font-bold">{t("match.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t("match.help")}</p>
      </div>

      <div className="grid grid-cols-2 gap-x-3 sm:gap-x-5 gap-y-3">
        <div className="flex flex-col gap-3">
          {leftOrder.map((w, i) => {
            const isDone = matched.includes(w.id!);
            return (
              <button
                key={w.id}
                type="button"
                disabled={isDone}
                aria-pressed={left === w.id}
                onClick={() => {
                  setLeft(w.id!);
                  tryPair(w.id!, right);
                }}
                className={cn(
                  "flex items-center gap-2.5 min-h-14 px-4 py-3 rounded-xl border-2 text-left text-base font-semibold transition-colors motion-reduce:transition-none cursor-pointer disabled:cursor-default",
                  tileClass(w.id!, "l"),
                )}
              >
                <span className="w-4 text-xs font-normal text-muted-foreground">
                  {i + 1}
                </span>
                <span className="flex-1 break-words">{w.text}</span>
                {isDone && <Check className="size-4" />}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-3">
          {rightOrder.map((w, i) => {
            const isDone = matched.includes(w.id!);
            return (
              <button
                key={w.id}
                type="button"
                disabled={isDone}
                aria-pressed={right === w.id}
                onClick={() => {
                  setRight(w.id!);
                  tryPair(left, w.id!);
                }}
                className={cn(
                  "flex items-center gap-2.5 min-h-14 px-4 py-3 rounded-xl border-2 text-left text-base font-medium transition-colors motion-reduce:transition-none cursor-pointer disabled:cursor-default",
                  tileClass(w.id!, "r"),
                )}
              >
                <span className="w-4 text-xs text-muted-foreground">
                  {RIGHT_KEYS[i]}
                </span>
                <span className="flex-1 break-words">
                  {shortMeaning(w.meaning)}
                </span>
                {isDone && <Check className="size-4" />}
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
};
