import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Difficulty, useDifficulty } from "../../difficulty";
import { speakWord } from "../../speech";
import { onlyLetters, shortMeaning, shuffle } from "../../utils";
import { FeedbackPill } from "../AskHud";
import { useCanvasLoop } from "../canvas";
import { sfx } from "../sfx";
import { Stage2D } from "../Stage2D";
import { StageProps } from "../types";
import { AskFeedback } from "../useAsk";
import { useEvent } from "../useEvent";
import { useStageKeys } from "../useStageKeys";
import { Direction, SnakeEngine } from "./engine";
import { SNAKE_WORLDS } from "./worlds";

/** Số chữ được ăn nhầm trong 1 từ trước khi bị tính sai. */
const SLIPS: Record<Difficulty, number> = { easy: 2, medium: 1, hard: 0 };
const LETTER_POINTS = 5;
const KEYS: Record<string, Direction> = {
  arrowup: "up",
  w: "up",
  arrowdown: "down",
  s: "down",
  arrowleft: "left",
  a: "left",
  arrowright: "right",
  d: "right",
};
const RARE = "etaoinshrdlucmfywgpbvk";

export const SnakeStage = ({
  level,
  questions,
  deck,
  paused,
  dead,
  onAnswer,
  onLife,
  onPoints,
  onComplete,
}: StageProps) => {
  const { t } = useTranslation("games");
  const { difficulty, tuning } = useDifficulty();
  const world = SNAKE_WORLDS[level];
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<SnakeEngine>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const right = useRef(0);
  const [word, setWord] = useState<VocabularyItem | null>(null);
  const [eaten, setEaten] = useState(0);
  const [slips, setSlips] = useState(0);
  const [waiting, setWaiting] = useState(true);
  const [feedback, setFeedback] = useState<AskFeedback | null>(null);

  const nextWord = useEvent(() => {
    if (dead) return;
    const w = deck.next();
    const letters = [...onlyLetters(w.text)];
    const decoys = shuffle([...RARE].filter((l) => !letters.includes(l))).slice(0, world.decoys);
    setWord(w);
    setEaten(0);
    setSlips(0);
    setWaiting(true);
    setFeedback(null);
    engine.current?.startWord(letters, decoys);
  });

  const finishWord = (correct: boolean, given?: string) => {
    const e = engine.current;
    if (!word || !e) return;
    e.stop();
    onAnswer(word, correct, given);
    setFeedback({ correct, word });
    window.setTimeout(() => void speakWord(word), 450);
    if (!correct) {
      onLife(-1);
      e.clock.after(3, nextWord);
      return;
    }
    e.cheer();
    right.current += 1;
    if (right.current >= questions) onComplete();
    else e.clock.after(1.8, nextWord);
  };

  const onLetter = useEvent((done: boolean) => {
    setEaten((n) => n + 1);
    onPoints(LETTER_POINTS);
    if (done) finishWord(true);
    else sfx("coin");
  });
  const onWrongLetter = useEvent((letter: string) => {
    if (!word) return;
    if (slips >= SLIPS[difficulty]) {
      finishWord(false, onlyLetters(word.text).slice(0, eaten) + letter);
      return;
    }
    sfx("hurt");
    setSlips(slips + 1);
  });
  const onCrash = useEvent(() => {
    sfx("hurt");
    setWaiting(true);
    onLife(-1);
  });

  useEffect(() => {
    const el = canvas.current!;
    const e = new SnakeEngine(
      world,
      {
        step: world.step / tuning.speed,
        portrait: el.clientWidth < el.clientHeight,
        solidWalls: difficulty === "hard",
        showNext: difficulty === "easy",
      },
      { onLetter, onWrongLetter, onCrash },
    );
    engine.current = e;
    e.clock.after(0.3, nextWord);
    return () => {
      engine.current = null;
    };
  }, [world, tuning.speed, difficulty, nextWord, onLetter, onWrongLetter, onCrash]);

  useEffect(() => {
    if (dead) engine.current?.stop();
  }, [dead]);

  useCanvasLoop(canvas, (c, w, h, dt) => {
    const e = engine.current;
    if (!e) return;
    if (!paused) e.update(dt);
    e.draw(c, w, h);
  });

  const turn = (direction: Direction) => {
    const e = engine.current;
    if (!e || paused || dead) return;
    e.turn(direction);
    if (e.mode === "run") setWaiting(false);
  };

  useStageKeys(!paused && !dead, (key) => {
    if (!KEYS[key]) return false;
    turn(KEYS[key]);
    return true;
  });

  const letters = word ? [...word.text.trim()] : [];
  const isLetter = (ch: string) => /[a-z]/i.test(ch);
  return (
    <div
      onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
      onPointerMove={(e) => {
        if (!swipe.current) return;
        const [dx, dy] = [e.clientX - swipe.current.x, e.clientY - swipe.current.y];
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => (swipe.current = null)}
    >
      <Stage2D
        canvas={canvas}
        background={world.frame}
        hud={
          feedback ? (
            <FeedbackPill feedback={feedback} />
          ) : (
            word && (
              <div className="flex flex-col items-center gap-2.5 px-3 py-2 text-center">
                <div>
                  <div className="text-sm">{t("snake.ask")}</div>
                  <div className="text-xl font-bold sm:text-2xl">{shortMeaning(word.meaning)}</div>
                </div>
                <div className="flex flex-wrap justify-center gap-1" aria-label={t("snake.slots")} role="img">
                  {letters.map((ch, i) => {
                    if (!isLetter(ch)) return <span key={i} className="w-3 text-center text-xl">{ch}</span>;
                    const order = letters.slice(0, i).filter(isLetter).length;
                    return (
                      <span
                        key={i}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-lg border-2 text-lg font-extrabold uppercase",
                          order < eaten
                            ? "game-pop border-amber-300 bg-amber-300 text-slate-900"
                            : order === eaten
                              ? "border-white bg-white/25"
                              : "border-white/45",
                        )}
                      >
                        {order < eaten ? ch : ""}
                      </span>
                    );
                  })}
                </div>
                <div
                  className={cn(
                    "rounded-full px-4 py-1 text-xs font-semibold",
                    waiting ? "bg-amber-300 text-slate-900" : "bg-black/25",
                  )}
                >
                  {waiting
                    ? t("snake.go")
                    : SLIPS[difficulty] > slips
                      ? t("snake.slips", { count: SLIPS[difficulty] - slips })
                      : t("snake.noSlips")}
                </div>
              </div>
            )
          )
        }
      />
    </div>
  );
};
