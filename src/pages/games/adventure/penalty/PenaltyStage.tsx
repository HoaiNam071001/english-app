import { cn } from "@/lib/utils";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDifficulty } from "../../difficulty";
import { speakWord } from "../../speech";
import { AskHud } from "../AskHud";
import { ASK_COLORS } from "../questions";
import { sfx } from "../sfx";
import { Stage3D } from "../three/Stage3D";
import { useEngine3D } from "../three/useEngine3D";
import { TimerBar } from "../TimerBar";
import { StageProps } from "../types";
import { useAsk } from "../useAsk";
import { useEvent } from "../useEvent";
import { useStageKeys } from "../useStageKeys";
import { PenaltyEngine } from "./engine";
import { PENALTY_WORLDS } from "./worlds";

const POWER_POINTS = 50;
/** Nửa bề rộng vùng xanh trên thanh lực (0–1). */
const GREEN = 0.13;

export const PenaltyStage = (props: StageProps) => {
  const { level, paused, dead, onPoints, onComplete } = props;
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const world = PENALTY_WORLDS[level];
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<PenaltyEngine>(null);
  const marker = useRef<HTMLDivElement>(null);
  const { ask, feedback, next, resolve } = useAsk(props, tuning.stageOptions);
  const [aimed, setAimed] = useState<number | null>(null);
  const [flying, setFlying] = useState(false);
  const [round, setRound] = useState(0);

  const nextQuestion = useEvent(() => {
    if (dead) return;
    const q = next();
    setAimed(null);
    setFlying(false);
    setRound((r) => r + 1);
    engine.current?.setTargets(q.options.map((o) => o.label), ASK_COLORS);
  });

  const settle = useEvent((id: string | null, power: boolean) => {
    const e = engine.current;
    const result = resolve(id);
    if (!e || !result) return;
    if (result.correct && power) onPoints(POWER_POINTS);
    if (result.done) {
      e.celebrate();
      onComplete();
    } else {
      e.after(result.correct ? 1.9 : 3.2, nextQuestion);
    }
  });

  const failed = useEngine3D(
    host,
    engine,
    (container, calm) => new PenaltyEngine(container, world, calm),
    (e) => e.after(0.8, nextQuestion),
    paused,
  );

  const aim = (index: number) => {
    if (!ask || flying || paused || !ask.options[index]) return;
    setAimed(index);
    engine.current?.aim(index);
    sfx("swoosh");
  };

  const shoot = () => {
    const option = aimed === null ? undefined : ask?.options[aimed];
    if (!ask || !option || flying || paused) return;
    // Đọc thẳng vị trí con trượt đang chạy bằng CSS
    const bar = marker.current!.parentElement!.getBoundingClientRect();
    const dot = marker.current!.getBoundingClientRect();
    const value = (dot.left + dot.width / 2 - bar.left) / bar.width;
    const power = Math.abs(value - 0.5) <= GREEN;
    setFlying(true);
    sfx("stomp");
    engine.current?.shoot(option.id === ask.word.id, power, () => settle(option.id, power));
  };

  useStageKeys(!paused && !dead, (key) => {
    const n = Number(key);
    if (n >= 1 && n <= tuning.stageOptions) aim(n - 1);
    else if (key === " " || key === "enter") shoot();
    else if (key === "r" && ask?.kind === "listen") void speakWord(ask.word);
    else return false;
    return true;
  });

  return (
    <Stage3D
      host={host}
      failed={failed}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        const hit = engine.current?.targetAt(e.clientX, e.clientY) ?? -1;
        if (hit >= 0) aim(hit);
      }}
    >
      <AskHud ask={ask} feedback={feedback} picked={aimed} onPick={aim}>
        <TimerBar
          key={round}
          seconds={world.seconds * tuning.time}
          paused={paused || flying || dead}
          onEnd={() => settle(null, false)}
        />
      </AskHud>
      {ask && !flying && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 p-5">
          {aimed === null ? (
            <p className="rounded-full bg-slate-950/75 px-5 py-2 text-sm font-semibold">{t("penalty.pickTarget")}</p>
          ) : (
            <>
              <div className="relative h-7 w-full max-w-sm overflow-hidden rounded-full border-2 border-white bg-linear-to-r from-red-600 via-amber-400 to-red-600">
                <div
                  className="absolute inset-y-0 bg-green-500"
                  style={{ left: `${(0.5 - GREEN) * 100}%`, width: `${GREEN * 200}%` }}
                />
                <div
                  ref={marker}
                  style={{ animationDuration: `${1.15 / tuning.speed}s`, animationPlayState: paused ? "paused" : "running" }}
                  className="power-marker absolute inset-y-0 w-2.5 rounded-full bg-white shadow-[0_0_0_2px_#0f172a]"
                />
              </div>
              <button
                type="button"
                onClick={shoot}
                className={cn(
                  "game-solid min-h-14 cursor-pointer rounded-full border-2 border-white px-10 text-xl font-extrabold",
                )}
              >
                {t("penalty.shoot")}
              </button>
            </>
          )}
        </div>
      )}
    </Stage3D>
  );
};
