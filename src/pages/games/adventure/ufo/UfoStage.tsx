import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../../difficulty";
import { speakWord } from "../../speech";
import { AskHud } from "../AskHud";
import { ASK_COLORS } from "../questions";
import { sfx } from "../sfx";
import { Stage3D } from "../three/Stage3D";
import { useEngine3D } from "../three/useEngine3D";
import { StageProps } from "../types";
import { useAsk } from "../useAsk";
import { useEvent } from "../useEvent";
import { useStageKeys } from "../useStageKeys";
import { UfoEngine } from "./engine";
import { UFO_WORLDS } from "./worlds";

export const UfoStage = (props: StageProps) => {
  const { level, paused, dead, onComplete } = props;
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<UfoEngine>(null);
  const { ask, feedback, next, resolve } = useAsk(props, tuning.stageOptions);

  const nextQuestion = useEvent(() => {
    if (!dead) engine.current?.launch(next().options.map((o) => o.label), ASK_COLORS);
  });

  const settle = useEvent((shot: number | null) => {
    const e = engine.current;
    if (!ask || !e) return;
    const right = ask.options.findIndex((o) => o.id === ask.word.id);
    const result = resolve(shot === null ? null : ask.options[shot].id);
    if (!result) return;
    e.resolve(shot, right);
    if (result.done) {
      e.celebrate();
      onComplete();
    } else {
      e.after(result.correct ? 1.6 : 3.2, nextQuestion);
    }
  });

  const failed = useEngine3D(
    host,
    engine,
    (container, calm) => {
      const world = UFO_WORLDS[level];
      return new UfoEngine(
        container,
        world,
        world.seconds * tuning.time,
        world.sway * tuning.speed,
        { onTimeout: () => settle(null) },
        calm,
      );
    },
    (e) => e.after(0.8, nextQuestion),
    paused,
  );

  const shoot = (fire: (e: UfoEngine) => number) => {
    const e = engine.current;
    if (!e || paused || dead) return;
    sfx("laser");
    const hit = fire(e);
    if (hit >= 0) e.after(0.08, () => settle(hit));
  };

  useStageKeys(!paused && !dead, (key) => {
    const n = Number(key);
    if (n >= 1 && n <= tuning.stageOptions) shoot((g) => g.fire(n - 1));
    else if (key === "r" && ask?.kind === "listen") void speakWord(ask.word);
    else return false;
    return true;
  });

  return (
    <Stage3D
      host={host}
      failed={failed}
      className="cursor-crosshair"
      onPointerMove={(e) => engine.current?.aimAt(e.clientX, e.clientY)}
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest("button")) shoot((g) => g.fireAt(e.clientX, e.clientY));
      }}
    >
      <AskHud ask={ask} feedback={feedback} />
      {ask && (
        <p className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-sm font-semibold [text-shadow:0_1px_4px_#000]">
          {t("ufo.tip")}
        </p>
      )}
    </Stage3D>
  );
};
