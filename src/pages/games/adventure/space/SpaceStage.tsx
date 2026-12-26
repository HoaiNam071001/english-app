import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { speakWord } from "../../speech";
import { isPlainKey, shortMeaning } from "../../utils";
import { AskPrompt } from "../AskPrompt";
import { Ask, makeAsk } from "../questions";
import { sfx } from "../sfx";
import { MAX_LIVES, StageProps } from "../types";
import { LANE_COLORS, SpaceEngine } from "./engine";
import { SPACE_WORLDS } from "./worlds";

const LANES = 3;
const GEM_POINTS = 5;

export const SpaceStage = ({
  level,
  questions,
  deck,
  pool,
  paused,
  dead,
  lives,
  onAnswer,
  onLife,
  onPoints,
  onComplete,
}: StageProps) => {
  const { t } = useTranslation("games");
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<SpaceEngine | null>(null);
  const right = useRef(0);
  const swipeX = useRef<number | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; word: VocabularyItem } | null>(null);
  const [failed, setFailed] = useState(false);

  const nextQuestion = useEffectEvent(() => {
    if (dead) return;
    const q = makeAsk(deck.next(), pool, LANES, true);
    setFeedback(null);
    setAsk(q);
    engine.current?.setGates(q.options.map((o) => o.label));
    if (q.kind === "listen") void speakWord(q.word);
  });

  const onGate = useEffectEvent((lane: number) => {
    const picked = ask?.options[lane];
    const e = engine.current;
    if (!ask || !picked || !e) return;
    const correct = picked.id === ask.word.id;
    e.resolveGate(correct);
    onAnswer(ask.word, correct, picked.label);
    setFeedback({ correct, word: ask.word });
    setAsk(null);
    e.after(0.5, () => void speakWord(ask.word));
    if (correct) right.current += 1;
    else onLife(-1);
    if (right.current >= questions) {
      e.warp();
      onComplete();
    } else {
      e.after(correct ? 1.7 : 3.6, nextQuestion);
    }
  });

  const onCrash = useEffectEvent(() => {
    sfx("hurt");
    onLife(-1);
  });

  const onPickup = useEffectEvent((kind: "gem" | "heart") => {
    sfx("coin");
    if (kind === "gem") onPoints(GEM_POINTS);
    else onLife(1);
  });

  const fail = useEffectEvent(() => setFailed(true));

  useEffect(() => {
    let e: SpaceEngine;
    try {
      e = new SpaceEngine(
        host.current!,
        SPACE_WORLDS[level],
        {
          onGate: (lane) => onGate(lane),
          onCrash: () => onCrash(),
          onPickup: (kind) => onPickup(kind),
        },
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    } catch (error) {
      console.error("WebGL unavailable", error);
      fail();
      return;
    }
    engine.current = e;
    right.current = 0;
    e.after(1.4, () => nextQuestion());
    return () => {
      engine.current = null;
      e.dispose();
    };
  }, [level]);

  useEffect(() => engine.current?.setPaused(paused), [paused]);
  useEffect(() => {
    if (dead) engine.current?.explode();
  }, [dead]);
  useEffect(() => {
    if (engine.current) engine.current.needHeart = lives < MAX_LIVES;
  }, [lives]);

  const steer = (direction: -1 | 1) => {
    engine.current?.move(direction);
    sfx("swoosh");
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!isPlainKey(e) || paused || dead) return;
    const key = e.key.toLowerCase();
    if (key === "arrowleft" || key === "a") steer(-1);
    else if (key === "arrowright" || key === "d") steer(1);
    else if (["1", "2", "3"].includes(key)) engine.current?.setLane(Number(key) - 1);
    else if (key === "r" && ask?.kind === "listen") void speakWord(ask.word);
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (failed) {
    return (
      <p className="m-auto max-w-md p-6 text-center text-base">{t("space.noWebgl")}</p>
    );
  }

  return (
    <div
      className="absolute inset-0 touch-none select-none overflow-hidden bg-slate-950 text-white"
      onPointerDown={(e) => (swipeX.current = e.clientX)}
      onPointerUp={(e) => {
        const dx = swipeX.current === null ? 0 : e.clientX - swipeX.current;
        swipeX.current = null;
        if (Math.abs(dx) > 30) steer(dx < 0 ? -1 : 1);
      }}
    >
      <div ref={host} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-2.5 p-3 [&_button]:pointer-events-auto">
        {ask && (
          <>
            <section
              aria-label={t("shell.questionLabel")}
              className="game-pop max-w-xl rounded-2xl border border-white/25 bg-slate-950/75 px-5 py-3 backdrop-blur-sm"
            >
              <AskPrompt ask={ask} compact />
            </section>
            <div className="grid w-full max-w-xl grid-cols-3 gap-2">
              {ask.options.map((o, i) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => engine.current?.setLane(i)}
                  style={{ backgroundColor: LANE_COLORS[i] }}
                  className="min-h-11 cursor-pointer rounded-xl border-2 border-white/60 px-2 py-1.5 text-sm font-bold break-words [overflow-wrap:anywhere] sm:text-lg"
                >
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}
        {feedback && (
          <div
            role="status"
            className={cn(
              "game-pop max-w-lg rounded-2xl px-6 py-3 text-center shadow-lg",
              feedback.correct ? "bg-green-700" : "bg-red-700",
            )}
          >
            <div className="text-sm font-medium">{t(feedback.correct ? "ask.right" : "ask.wrong")}</div>
            <div className="text-xl font-bold break-words">
              {feedback.word.text} · {shortMeaning(feedback.word.meaning)}
            </div>
          </div>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex justify-between p-4 [@media(hover:hover)]:hidden">
        {([-1, 1] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-label={t(d < 0 ? "space.left" : "space.right")}
            onClick={() => steer(d)}
            className="flex size-18 items-center justify-center rounded-full border-2 border-white/50 bg-slate-950/50 active:bg-white/30"
          >
            {d < 0 ? <ChevronLeft className="size-9" /> : <ChevronRight className="size-9" />}
          </button>
        ))}
      </div>
    </div>
  );
};
