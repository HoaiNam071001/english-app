import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { Lightbulb } from "lucide-react";
import { KeyboardEvent as ReactKeyboardEvent, PointerEvent, useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../difficulty";
import { pop } from "../meta";
import { speakWord } from "../speech";
import { GameProps } from "../types";
import { useElapsed, useGameRun } from "../useGameRun";
import { evenChunks, onlyLetters, shortMeaning, shuffle } from "../utils";
import { buildWordGrid, lineCells } from "../wordGrid";
import { GameShell, SpeakButton, StatPill, StreakPill, TimerPill } from "./GameShell";

const ROUND_SIZE = 6;
const POINTS = 90;
const HINT_PENALTY = 30;

export const WordSearchGame = ({ words, onFinish, onExit }: GameProps) => {
  const { t } = useTranslation("games");
  const { difficulty } = useDifficulty();
  const run = useGameRun(onFinish);
  const elapsed = useElapsed(run.startedAt);
  const [rounds] = useState(() => evenChunks(shuffle(words), ROUND_SIZE));
  const [round, setRound] = useState(0);
  /** Từ đã tìm thấy → các ô của nó. */
  const [found, setFound] = useState<Record<string, number[]>>({});
  const [revealed, setRevealed] = useState(false);
  const [hinted, setHinted] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);
  const drag = useRef<{ start: number; last: number; before: number | null } | null>(null);
  const board = useRef<HTMLDivElement>(null);

  const roundWords = rounds[round];
  const grid = useMemo(() => buildWordGrid(roundWords.map((w) => onlyLetters(w.text)), difficulty), [roundWords, difficulty]);
  const done = revealed || roundWords.every((w) => found[w.id!]);

  const colorOf = useMemo(() => {
    const map = new Map<number, number>();
    roundWords.forEach((w, i) => found[w.id!]?.forEach((cell) => map.set(cell, i)));
    return map;
  }, [roundWords, found]);
  const missed = useMemo(
    () => new Set(revealed ? roundWords.flatMap((w, i) => (found[w.id!] ? [] : grid.placed[i])) : []),
    [revealed, roundWords, found, grid],
  );
  const hintCells = new Set(roundWords.flatMap((w, i) => (hinted.includes(w.id!) ? [grid.placed[i][0]] : [])));
  const selection = new Set(anchor === null ? [] : lineCells(anchor, hover ?? anchor, grid.size));

  const commit = (from: number, to: number) => {
    setAnchor(null);
    setHover(null);
    if (done) return;
    const cells = lineCells(from, to, grid.size);
    const text = cells.map((c) => grid.cells[c]).join("");
    const reversed = [...text].reverse().join("");
    const hit = roundWords.find((w) => !found[w.id!] && [text, reversed].includes(onlyLetters(w.text)));
    if (!hit) return;
    setFound((f) => ({ ...f, [hit.id!]: cells }));
    run.answer(hit.id!, true, POINTS - (hinted.includes(hit.id!) ? HINT_PENALTY : 0));
    void speakWord(hit);
  };

  /** Chọn kiểu chạm: ô đầu rồi ô cuối. */
  const tap = (cell: number, before: number | null) => {
    if (before === null) {
      setAnchor(cell);
      setHover(cell);
    } else if (before === cell) {
      setAnchor(null);
      setHover(null);
    } else commit(before, cell);
  };

  const cellAt = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-cell]");
    return el && board.current?.contains(el) ? Number(el.dataset.cell) : null;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const cell = cellAt(e);
    if (cell === null || done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { start: cell, last: cell, before: anchor };
    if (anchor === null) setAnchor(cell);
    setHover(cell);
  };
  const onPointerMove = (e: PointerEvent) => {
    const cell = cellAt(e);
    if (!drag.current || cell === null || cell === drag.current.last) return;
    drag.current.last = cell;
    setAnchor(drag.current.start);
    setHover(cell);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.last !== d.start) commit(d.start, d.last);
    else tap(d.start, d.before);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -grid.size, ArrowDown: grid.size }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = focus + step;
    const sideways = Math.abs(step) === 1;
    if (to < 0 || to >= grid.cells.length) return;
    if (sideways && Math.floor(to / grid.size) !== Math.floor(focus / grid.size)) return;
    setFocus(to);
    if (anchor !== null) setHover(to);
    board.current?.querySelector<HTMLElement>(`[data-cell="${to}"]`)?.focus();
  };

  const giveUp = () => {
    roundWords.filter((w) => !found[w.id!]).forEach((w) => run.answer(w.id!, false));
    setAnchor(null);
    setRevealed(true);
  };

  const hint = () => {
    const target = roundWords.find((w) => !found[w.id!] && !hinted.includes(w.id!));
    if (target) setHinted((h) => [...h, target.id!]);
  };

  const { finish } = run;
  const next = useCallback(() => {
    if (round + 1 >= rounds.length) return finish();
    setRound(round + 1);
    setFound({});
    setHinted([]);
    setRevealed(false);
    setFocus(0);
  }, [round, rounds.length, finish]);

  const doneCount =
    rounds.slice(0, round).reduce((n, r) => n + r.length, 0) + (revealed ? roundWords.length : Object.keys(found).length);

  const clue = (w: VocabularyItem, i: number) => {
    const isFound = !!found[w.id!];
    const show = isFound || revealed;
    return (
      <li
        key={w.id}
        className={cn(
          "flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-2",
          isFound ? cn("game-pop", pop(i).tile) : show ? "border-red-400 bg-red-50 dark:bg-red-500/10" : "bg-card",
        )}
      >
        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold", pop(i).solid)}>
          {i + 1}
        </span>
        <span className="min-w-0 flex-1 break-words">
          <span className="block font-semibold">{shortMeaning(w.meaning)}</span>
          <span className={cn("block text-sm", !show && "text-muted-foreground")}>
            {show ? <strong>{w.text}</strong> : t("scramble.letters", { count: onlyLetters(w.text).length })}
          </span>
        </span>
        {show && <SpeakButton word={w} />}
      </li>
    );
  };

  return (
    <GameShell
      gameId="wordsearch"
      subtitle={t("match.round", { current: round + 1, total: rounds.length })}
      current={doneCount}
      total={words.length}
      progressLabel={t("wordsearch.progress", { done: doneCount, total: words.length })}
      onExit={onExit}
      width="wide"
      right={
        <>
          <TimerPill ms={elapsed} />
          <StreakPill streak={run.streak} />
          <StatPill>{t("shell.points", { count: run.score })}</StatPill>
        </>
      }
    >
      <div className="text-center">
        <h1 className="text-2xl font-bold">{t("wordsearch.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("wordsearch.help")} {t(`wordsearch.directions.${difficulty}`)}</p>
      </div>
      <div className="mx-auto grid w-full max-w-4xl items-start gap-5 md:grid-cols-[1.2fr_1fr]">
        <div
          ref={board}
          role="group"
          aria-label={t("wordsearch.board")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null;
            setAnchor(null);
          }}
          onKeyDown={onKeyDown}
          className="game-tint grid touch-none select-none gap-0.5 rounded-2xl border-2 p-2 sm:gap-1 sm:p-3"
          style={{ gridTemplateColumns: `repeat(${grid.size}, minmax(0, 1fr))` }}
        >
          {grid.cells.map((c, i) => {
            const color = colorOf.get(i);
            return (
              <button
                key={i}
                type="button"
                data-cell={i}
                tabIndex={i === focus ? 0 : -1}
                onFocus={() => setFocus(i)}
                // Chuột / cảm ứng đã xử lý ở pointer; ở đây chỉ nhận Enter và Space
                onClick={(e) => e.detail === 0 && !done && tap(i, anchor)}
                className={cn(
                  "flex aspect-square cursor-pointer items-center justify-center rounded-md bg-card text-base font-bold uppercase sm:text-xl",
                  hintCells.has(i) && color === undefined && "ring-2 ring-amber-500 ring-inset",
                  missed.has(i) && "bg-red-200 text-red-900 dark:bg-red-500/40 dark:text-red-50",
                  color !== undefined && pop(color).solid,
                  selection.has(i) && "bg-foreground text-background",
                )}
              >
                {c}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-3">
          <ol className="flex flex-col gap-2">{roundWords.map(clue)}</ol>
          {done ? (
            <Button size="lg" onClick={next} autoFocus>
              {t(round + 1 < rounds.length ? "wordsearch.next" : "wordsearch.finish")}
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                size="lg"
                variant="outline"
                className="flex-1"
                onClick={hint}
                disabled={roundWords.every((w) => found[w.id!] || hinted.includes(w.id!))}
              >
                <Lightbulb />
                {t("wordsearch.hint", { points: HINT_PENALTY })}
              </Button>
              <Button size="lg" variant="outline" className="flex-1" onClick={giveUp}>
                {t("wordsearch.reveal")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
};
