import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../../difficulty";
import { speakWord } from "../../speech";
import { AskHud } from "../AskHud";
import { prefersCalm, useCanvasLoop } from "../canvas";
import { sfx } from "../sfx";
import { Stage2D } from "../Stage2D";
import { TimerBar } from "../TimerBar";
import { StageProps } from "../types";
import { useAsk } from "../useAsk";
import { useEvent } from "../useEvent";
import { useStageKeys } from "../useStageKeys";
import { MinerEngine } from "./engine";
import { MINER_WORLDS } from "./worlds";

const GEM_POINTS = 20;

export const MinerStage = (props: StageProps) => {
  const { level, paused, dead, onPoints, onComplete } = props;
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const world = MINER_WORLDS[level];
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<MinerEngine>(null);
  const [calm] = useState(prefersCalm);
  const [round, setRound] = useState(0);
  const { ask, feedback, next, resolve } = useAsk(props, tuning.stageOptions);

  const nextQuestion = useEvent(() => {
    if (dead) return;
    const q = next();
    setRound((r) => r + 1);
    engine.current?.setNuggets(q.options.map((o) => o.label));
  });

  const settle = useEvent((index: number | null) => {
    const e = engine.current;
    if (!ask || !e) return;
    const right = ask.options.findIndex((o) => o.id === ask.word.id);
    const result = resolve(index === null ? null : ask.options[index].id);
    if (!result) return;
    e.resolve(result.correct, right);
    if (result.done) onComplete();
    else e.clock.after(result.correct ? 1.6 : 3.2, nextQuestion);
  });

  const onGem = useEvent(() => {
    sfx("coin");
    onPoints(GEM_POINTS);
  });

  useEffect(() => {
    const e = new MinerEngine(world, world.swing * tuning.speed, {
      onNugget: settle,
      onGem,
      onRock: () => sfx("stomp"),
    });
    engine.current = e;
    e.clock.after(0.4, nextQuestion);
    return () => {
      engine.current = null;
    };
  }, [world, tuning.speed, nextQuestion, settle, onGem]);

  useCanvasLoop(canvas, (c, w, h, dt) => {
    const e = engine.current;
    if (!e) return;
    if (!paused) e.update(dt);
    e.draw(c, w, h, calm);
  });

  const fire = () => {
    if (!paused && !dead && engine.current?.fire()) sfx("swoosh");
  };

  useStageKeys(!paused && !dead, (key) => {
    if (key === " " || key === "arrowdown" || key === "enter") fire();
    else if (key === "r" && ask?.kind === "listen") void speakWord(ask.word);
    else return false;
    return true;
  });

  return (
    <Stage2D
      canvas={canvas}
      background={world.sky[0]}
      onTap={fire}
      hud={
        <AskHud className="relative w-full" ask={ask} feedback={feedback}>
          <TimerBar
            key={round}
            seconds={world.seconds * tuning.time}
            paused={paused || dead}
            onEnd={() => settle(null)}
          />
        </AskHud>
      }
    >
      <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs font-semibold text-white/85">
        {t("miner.tip")}
      </p>
    </Stage2D>
  );
};
