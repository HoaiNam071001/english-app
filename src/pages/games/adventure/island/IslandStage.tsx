import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnswerFeedback, KeyHint } from "../../components/GameShell";
import { ANSWER_STATE, pop } from "../../meta";
import { speakWord } from "../../speech";
import { isPlainKey } from "../../utils";
import { AskPrompt } from "../AskPrompt";
import { Ask, makeAsk } from "../questions";
import { sfx } from "../sfx";
import { StageProps } from "../types";
import { drawIsland } from "./draw";
import { IslandEngine } from "./engine";
import { ISLAND_WORLDS } from "./levels";

const OPTIONS = 4;
const MOVE_KEYS: Record<string, "left" | "right" | "jump"> = {
  arrowleft: "left",
  a: "left",
  arrowright: "right",
  d: "right",
  arrowup: "jump",
  w: "jump",
  " ": "jump",
};

const TouchButton = ({
  label,
  onPress,
  onRelease,
  children,
}: {
  label: string;
  onPress: () => void;
  onRelease: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    onPointerDown={(e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      onPress();
    }}
    onPointerUp={onRelease}
    onPointerCancel={onRelease}
    onContextMenu={(e) => e.preventDefault()}
    className="flex size-17 items-center justify-center rounded-full border-2 border-white/70 bg-slate-950/45 text-white active:bg-white/40 [&_svg]:size-8"
  >
    {children}
  </button>
);

export const IslandStage = ({
  level,
  deck,
  pool,
  paused,
  dead,
  onAnswer,
  onLife,
  onPoints,
  onComplete,
}: StageProps) => {
  const { t } = useTranslation("games");
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<IslandEngine | null>(null);
  const pausedRef = useRef(paused);
  const [ask, setAsk] = useState<{ q: Ask; boss: boolean } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const openAsk = useEffectEvent((boss: boolean) => {
    if (dead) return;
    const q = makeAsk(deck.next(), pool, OPTIONS);
    setPicked(null);
    setAsk({ q, boss });
    if (q.kind === "listen") void speakWord(q.word);
  });
  const hurt = useEffectEvent(() => onLife(-1));
  const heal = useEffectEvent(() => onLife(1));
  const points = useEffectEvent((n: number) => onPoints(n));
  const win = useEffectEvent(() => onComplete());

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const e = new IslandEngine(ISLAND_WORLDS[level], {
      onGate: () => openAsk(false),
      onBossTurn: () => openAsk(true),
      onHurt: () => hurt(),
      onHeart: () => heal(),
      onPoints: (n) => points(n),
      onWin: () => win(),
      onSound: sfx,
    });
    engine.current = e;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      el.width = Math.round(el.clientWidth * ratio);
      el.height = Math.round(el.clientHeight * ratio);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    let last = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!pausedRef.current) e.update(dt);
      if (el.width && el.height) drawIsland(ctx, e, el.width, el.height, dt, calm);
    });
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      engine.current = null;
    };
  }, [level]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) engine.current?.resetInput();
  }, [paused]);
  useEffect(() => {
    if (dead) engine.current?.die();
  }, [dead]);

  const press = (action: "left" | "right" | "jump") => {
    const e = engine.current;
    if (!e || e.mode !== "play" || paused) return;
    if (action === "jump") e.pressJump();
    else e.input[action] = true;
  };
  const release = (action: "left" | "right" | "jump") => {
    const e = engine.current;
    if (!e) return;
    if (action === "jump") e.releaseJump();
    else e.input[action] = false;
  };

  const resume = () => {
    if (!ask || !picked) return;
    const correct = picked === ask.q.word.id;
    setAsk(null);
    setPicked(null);
    if (ask.boss) engine.current?.answerBoss(correct);
    else engine.current?.answerGate(correct);
  };

  const choose = (id: string) => {
    if (!ask || picked) return;
    const { word, options } = ask.q;
    setPicked(id);
    onAnswer(word, id === word.id, options.find((o) => o.id === id)?.label);
    window.setTimeout(() => void speakWord(word), 450);
  };

  const correct = !!picked && picked === ask?.q.word.id;
  const autoResume = useEffectEvent(resume);
  useEffect(() => {
    if (!correct || paused) return;
    const id = setTimeout(() => autoResume(), 1500);
    return () => clearTimeout(id);
  }, [correct, paused]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.type === "keyup") {
      const action = MOVE_KEYS[e.key.toLowerCase()];
      if (action) release(action);
      return;
    }
    if (!isPlainKey(e) || paused || dead) return;
    if (ask) {
      const option = ask.q.options[Number(e.key) - 1];
      if (option) choose(option.id);
      else if (e.key === "Enter" && picked) resume();
      else if (e.key.toLowerCase() === "r" && ask.q.kind === "listen") void speakWord(ask.q.word);
      else return;
      e.preventDefault();
      return;
    }
    const action = MOVE_KEYS[e.key.toLowerCase()];
    if (!action || engine.current?.mode !== "play") return;
    e.preventDefault();
    if (!e.repeat) press(action);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    window.addEventListener("keyup", listener);
    return () => {
      window.removeEventListener("keydown", listener);
      window.removeEventListener("keyup", listener);
    };
  }, []);

  return (
    <div className="absolute inset-0 touch-none select-none overflow-hidden">
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />

      {ask && (
        <div className="absolute inset-x-0 top-0 z-10 flex max-h-full justify-center overflow-auto p-3 pb-10 touch-pan-y">
          <section
            role="dialog"
            aria-label={t("shell.questionLabel")}
            className="game-pop w-full max-w-2xl overflow-hidden rounded-2xl bg-card text-card-foreground shadow-2xl"
          >
            <div className="game-panel px-5 py-4">
              <div className="mb-1 text-center text-xs font-bold uppercase tracking-wide">
                {t(ask.boss ? "island.bossAsk" : "island.gateAsk")}
              </div>
              <AskPrompt ask={ask.q} compact />
            </div>
            <div className="flex flex-col gap-3 p-3 sm:p-4">
              <div className="grid grid-cols-2 gap-2.5">
                {ask.q.options.map((o, i) => {
                  const isRight = !!picked && o.id === ask.q.word.id;
                  const isWrong = picked === o.id && !correct;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      disabled={!!picked}
                      onClick={() => choose(o.id)}
                      className={cn(
                        "flex min-h-12 items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left font-semibold cursor-pointer disabled:cursor-default",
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
                      <span className="min-w-0 flex-1 break-words">{o.label}</span>
                    </button>
                  );
                })}
              </div>
              {picked && (
                <AnswerFeedback
                  correct={correct}
                  word={ask.q.word}
                  title={t(correct ? "ask.right" : "ask.wrong")}
                  action={
                    !correct && (
                      <Button size="lg" onClick={resume}>
                        {t("ask.continue")}
                      </Button>
                    )
                  }
                />
              )}
            </div>
          </section>
        </div>
      )}

      {!ask && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 [@media(hover:hover)]:hidden">
          <div className="flex gap-3">
            <TouchButton label={t("space.left")} onPress={() => press("left")} onRelease={() => release("left")}>
              <ArrowLeft />
            </TouchButton>
            <TouchButton label={t("space.right")} onPress={() => press("right")} onRelease={() => release("right")}>
              <ArrowRight />
            </TouchButton>
          </div>
          <TouchButton label={t("island.jump")} onPress={() => press("jump")} onRelease={() => release("jump")}>
            <ArrowUp />
          </TouchButton>
        </div>
      )}
    </div>
  );
};
