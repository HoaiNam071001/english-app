import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../../difficulty";
import { speakWord } from "../../speech";
import { AskHud } from "../AskHud";
import { sfx } from "../sfx";
import { Stage3D } from "../three/Stage3D";
import { useEngine3D } from "../three/useEngine3D";
import { StageProps } from "../types";
import { useAsk } from "../useAsk";
import { useEvent } from "../useEvent";
import { useStageKeys } from "../useStageKeys";
import { LANE_COLORS, SpaceEngine } from "./engine";
import { SPACE_WORLDS } from "./worlds";

const LANES = 3;
const GEM_POINTS = 5;

export const SpaceStage = (props: StageProps) => {
  const { level, paused, dead, lives, onLife, onPoints, onComplete } = props;
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<SpaceEngine>(null);
  const swipeX = useRef<number | null>(null);
  const { ask, feedback, next, resolve } = useAsk(props, LANES);

  const nextQuestion = useEvent(() => {
    if (!dead) engine.current?.setGates(next().options.map((o) => o.label));
  });

  const onGate = useEvent((lane: number) => {
    const picked = ask?.options[lane];
    const e = engine.current;
    if (!picked || !e) return;
    const result = resolve(picked.id);
    if (!result) return;
    e.resolveGate(result.correct);
    if (result.done) {
      e.warp();
      onComplete();
    } else {
      e.after(result.correct ? 1.7 : 3.6, nextQuestion);
    }
  });

  const onCrash = useEvent(() => {
    sfx("hurt");
    onLife(-1);
  });

  const onPickup = useEvent((kind: "gem" | "heart") => {
    sfx("coin");
    if (kind === "gem") onPoints(GEM_POINTS);
    else onLife(1);
  });

  const failed = useEngine3D(
    host,
    engine,
    (container, calm) => {
      const world = SPACE_WORLDS[level];
      return new SpaceEngine(
        container,
        { ...world, speed: world.speed * tuning.speed },
        {
          onGate,
          onCrash,
          onPickup,
        },
        calm,
      );
    },
    (e) => e.after(1.4, nextQuestion),
    paused,
  );

  useEffect(() => {
    if (dead) engine.current?.explode();
  }, [dead]);
  useEffect(() => {
    if (engine.current) engine.current.needHeart = lives < tuning.lives;
  }, [lives, tuning.lives]);

  const steer = (direction: -1 | 1) => {
    engine.current?.move(direction);
    sfx("swoosh");
  };

  useStageKeys(!paused && !dead, (key) => {
    if (key === "arrowleft" || key === "a") steer(-1);
    else if (key === "arrowright" || key === "d") steer(1);
    else if (["1", "2", "3"].includes(key)) engine.current?.setLane(Number(key) - 1);
    else if (key === "r" && ask?.kind === "listen") void speakWord(ask.word);
    else return false;
    return true;
  });

  return (
    <Stage3D
      host={host}
      failed={failed}
      onPointerDown={(e) => (swipeX.current = e.clientX)}
      onPointerUp={(e) => {
        const dx = swipeX.current === null ? 0 : e.clientX - swipeX.current;
        swipeX.current = null;
        if (Math.abs(dx) > 30) steer(dx < 0 ? -1 : 1);
      }}
    >
      <AskHud
        ask={ask}
        feedback={feedback}
        colors={LANE_COLORS}
        onPick={(i) => engine.current?.setLane(i)}
      />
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
    </Stage3D>
  );
};
