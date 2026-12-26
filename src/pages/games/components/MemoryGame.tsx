import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { pop } from "../meta";
import { speakWord } from "../speech";
import { GameProps } from "../types";
import { useElapsed, useGameRun } from "../useGameRun";
import { evenChunks, shortMeaning, shuffle } from "../utils";
import { GameShell, StatPill, StreakPill, TimerPill } from "./GameShell";

const POINTS = 100;
const MISS_PENALTY = 15;

export const MemoryGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  // Vài lần lật nhầm đầu là do chưa biết vị trí; quá tuning.memoryMisses mới tính là chưa nhớ từ
  const { tuning } = useDifficulty();
  const run = useGameRun(onFinish);
  const { finish } = run;
  const elapsed = useElapsed(run.startedAt);
  const [rounds] = useState(() => evenChunks(shuffle(words), tuning.pairs));
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [flips, setFlips] = useState(0);
  const misses = useRef(new Map<string, { count: number; given: string }>());

  const cards = useMemo(
    () =>
      shuffle(
        (rounds[round] ?? []).flatMap((word) => [
          { key: `en-${word.id}`, side: "en" as const, word },
          { key: `vi-${word.id}`, side: "vi" as const, word },
        ]),
      ),
    [rounds, round],
  );
  const roundSize = cards.length / 2;

  // Lật nhầm: cho xem cả 2 thẻ một lúc rồi úp lại
  useEffect(() => {
    if (open.length < 2) return;
    const id = setTimeout(() => setOpen([]), 1200);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (matched.length < roundSize) return;
    const id = setTimeout(() => {
      if (round + 1 >= rounds.length) return finish();
      setMatched([]);
      setRound(round + 1);
    }, 1100);
    return () => clearTimeout(id);
  }, [matched, roundSize, round, rounds.length, finish]);

  const flip = (card: (typeof cards)[number]) => {
    if (open.length >= 2 || open.includes(card.key)) return;
    setFlips((n) => n + 1);
    if (card.side === "en") void speakWord(card.word);
    const first = cards.find((c) => c.key === open[0]);
    // Lật 2 thẻ cùng màu thì chỉ đổi sang thẻ mới
    if (!first || first.side === card.side) return setOpen([card.key]);

    const en = card.side === "en" ? card.word : first.word;
    const vi = card.side === "vi" ? card.word : first.word;
    const miss = misses.current.get(en.id!);
    if (en.id === vi.id) {
      const count = miss?.count ?? 0;
      run.answer(en.id!, count < tuning.memoryMisses, Math.max(40, POINTS - count * MISS_PENALTY), miss?.given);
      setMatched((m) => [...m, en.id!]);
      setOpen([]);
      if (card.side === "vi") void speakWord(en);
    } else {
      misses.current.set(en.id!, { count: (miss?.count ?? 0) + 1, given: shortMeaning(vi.meaning) });
      setOpen([first.key, card.key]);
    }
  };

  const done = rounds.slice(0, round).reduce((n, r) => n + r.length, 0) + matched.length;

  return (
    <GameShell
      gameId="memory"
      subtitle={t("match.round", { current: round + 1, total: rounds.length })}
      current={done}
      total={words.length}
      progressLabel={t("match.progress", { done, total: words.length })}
      onExit={onExit}
      right={
        <>
          <TimerPill ms={elapsed} />
          <StreakPill streak={run.streak} />
          <StatPill>{t("memory.flips", { count: flips })}</StatPill>
        </>
      }
    >
      <div className="text-center">
        <h1 className="text-2xl font-bold">{t("memory.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("memory.help")}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {cards.map((card, i) => {
          const pair = matched.indexOf(card.word.id!);
          const isMatched = pair >= 0;
          const shown = isMatched || open.includes(card.key);
          const wrong = open.length === 2 && shown && !isMatched;
          const label = card.side === "en" ? card.word.text : shortMeaning(card.word.meaning);
          return (
            <button
              key={`${round}-${card.key}`}
              type="button"
              disabled={isMatched}
              onClick={() => flip(card)}
              aria-label={shown ? label : t(`memory.back.${card.side}`, { n: i + 1 })}
              className={cn(
                "h-28 w-[calc((100%-1.5rem)/3)] rounded-2xl sm:h-34 sm:w-[calc((100%-2.25rem)/4)]",
                !isMatched && "cursor-pointer",
              )}
            >
              <span
                key={shown ? "front" : "back"}
                className={cn(
                  "game-flip flex size-full flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center font-bold [overflow-wrap:anywhere]",
                  !shown && "border-white/40 text-white shadow-md",
                  !shown && (card.side === "en" ? "bg-indigo-600" : "bg-pink-600"),
                  shown && !isMatched && (card.side === "en" ? pop(0).tile : pop(3).tile),
                  wrong && "game-shake border-red-400 dark:border-red-500",
                  isMatched && pop(pair).tile,
                )}
              >
                {shown ? (
                  <>
                    <span className="line-clamp-4 text-sm sm:text-lg">{label}</span>
                    {isMatched && <Check className="size-4.5" />}
                  </>
                ) : (
                  <span className="text-2xl sm:text-3xl">{card.side.toUpperCase()}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </GameShell>
  );
};
