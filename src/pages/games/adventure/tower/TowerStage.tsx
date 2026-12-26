import { cn } from "@/lib/utils";
import { useRef, useState } from "react";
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
import { DropResult, TowerEngine } from "./engine";
import { TOWER_WORLDS } from "./worlds";

const PERFECT_POINTS = 40;
/** Khối nở ra khi trả lời đúng / co lại khi sai. */
const GROW = 0.55;
const SHRINK = -0.9;

export const TowerStage = (props: StageProps) => {
  const { level, paused, dead, onLife, onPoints, onComplete } = props;
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<TowerEngine>(null);
  const done = useRef(false);
  const { ask, feedback, next, resolve } = useAsk(props, tuning.stageOptions, false);
  /** Đang có khối trượt, chờ người chơi thả. */
  const [sliding, setSliding] = useState(false);
  const [note, setNote] = useState<DropResult | null>(null);

  const nextQuestion = useEvent(() => {
    if (dead) return;
    setNote(null);
    next();
  });

  const slide = useEvent(() => {
    if (dead) return;
    setNote(null);
    setSliding(true);
    engine.current?.slideIn();
  });

  const failed = useEngine3D(
    host,
    engine,
    (container, calm) => {
      const world = TOWER_WORLDS[level];
      return new TowerEngine(container, world, world.speed * tuning.speed, calm);
    },
    (e) => e.after(0.7, nextQuestion),
    paused,
  );

  const choose = (index: number) => {
    const e = engine.current;
    const option = ask?.options[index];
    if (!e || !option || paused || dead) return;
    const result = resolve(option.id);
    if (!result) return;
    e.grow(result.correct ? GROW : SHRINK);
    if (result.correct) {
      done.current = result.done;
      e.after(0.7, slide);
    } else {
      e.tremble();
      e.after(3, nextQuestion);
    }
  };

  const drop = () => {
    const e = engine.current;
    if (!e || !sliding || paused || dead) return;
    const result = e.drop();
    if (!result) return;
    setSliding(false);
    setNote(result);
    if (result === "miss") {
      sfx("hurt");
      onLife(-1);
      e.after(1.3, slide);
      return;
    }
    sfx(result === "perfect" ? "coin" : "stomp");
    if (result === "perfect") onPoints(PERFECT_POINTS);
    if (done.current) {
      e.celebrate();
      onComplete();
    } else {
      e.after(1, nextQuestion);
    }
  };

  useStageKeys(!paused && !dead, (key, e) => {
    const n = Number(key);
    if (n >= 1 && n <= tuning.stageOptions) choose(n - 1);
    else if ((key === " " || key === "enter") && sliding) {
      if (!e.repeat) drop();
    } else if (key === "r" && ask?.kind === "listen") void speakWord(ask.word);
    else return false;
    return true;
  });

  return (
    <Stage3D
      host={host}
      failed={failed}
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest("button")) drop();
      }}
    >
      <AskHud ask={ask} feedback={note ? null : feedback} onPick={choose} />
      {note && (
        <div
          role="status"
          className={cn(
            "game-pop pointer-events-none absolute inset-x-0 top-5 mx-auto w-fit rounded-2xl px-6 py-3 text-xl font-extrabold shadow-lg",
            note === "miss" ? "bg-red-700" : note === "perfect" ? "bg-amber-700" : "bg-green-700",
          )}
        >
          {t(`tower.${note}`, { points: PERFECT_POINTS })}
        </div>
      )}
      {sliding && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center p-6">
          <button
            type="button"
            onClick={drop}
            className="game-solid min-h-14 cursor-pointer rounded-full border-2 border-white px-10 text-xl font-extrabold"
          >
            {t("tower.drop")}
          </button>
        </div>
      )}
    </Stage3D>
  );
};
