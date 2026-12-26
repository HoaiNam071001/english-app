import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Difficulty, useDifficulty } from "../../difficulty";
import { speakWord } from "../../speech";
import { onlyLetters, pickDistractors, shortMeaning, shuffle } from "../../utils";
import { FeedbackPill } from "../AskHud";
import { prefersCalm, useCanvasLoop } from "../canvas";
import { ASK_COLORS } from "../questions";
import { sfx } from "../sfx";
import { Stage2D } from "../Stage2D";
import { StageProps } from "../types";
import { AskFeedback } from "../useAsk";
import { useEvent } from "../useEvent";
import { useStageKeys } from "../useStageKeys";
import { CastleEngine, hintOf } from "./engine";
import { CASTLE_WORLDS } from "./worlds";

const OPTIONS = 4;
/** Dễ chỉ cần bấm nút nên quái đi nhanh hơn so với khi phải gõ. */
const EASY_PACE = 0.45;
const GAP_SECONDS = 1.1;

/** Số quái cùng lúc trên sân. */
const crowd = (difficulty: Difficulty, level: number) => {
  if (difficulty === "easy") return 1;
  return difficulty === "medium" ? 2 : level < 3 ? 2 : 3;
};

interface Choice {
  target: VocabularyItem;
  options: VocabularyItem[];
  /** Đáp án sai đã bấm. */
  tried: string[];
}

export const CastleStage = ({
  level,
  questions,
  deck,
  pool,
  paused,
  dead,
  lives,
  onAnswer,
  onLife,
  onComplete,
}: StageProps) => {
  const { t } = useTranslation("games");
  const { difficulty, tuning } = useDifficulty();
  const typing = difficulty !== "easy";
  const world = CASTLE_WORLDS[level];
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const engine = useRef<CastleEngine>(null);
  /** Từ của các con quái đang ở trên sân. */
  const field = useRef(new Map<string, VocabularyItem>());
  const right = useRef(0);
  const [calm] = useState(prefersCalm);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [text, setText] = useState("");
  const [shaking, setShaking] = useState(0);
  const [feedback, setFeedback] = useState<AskFeedback | null>(null);

  const spawn = useEvent(() => {
    const e = engine.current;
    if (!e || dead || right.current + field.current.size >= questions) return;
    let word = deck.next();
    for (let i = 0; i < 6 && field.current.has(word.id!); i++) word = deck.next();
    if (field.current.has(word.id!)) return;
    field.current.set(word.id!, word);
    e.spawn({
      id: word.id!,
      meaning: shortMeaning(word.meaning),
      hint: difficulty === "medium" ? hintOf(word.text) : "",
    });
    if (typing) return;
    setChoice({
      target: word,
      options: shuffle([word, ...pickDistractors(word, pool, OPTIONS - 1, (w) => w.text)]),
      tried: [],
    });
  });

  const say = (word: VocabularyItem, correct: boolean) => {
    setFeedback({ word, correct });
    window.setTimeout(() => void speakWord(word), 250);
  };

  const defeat = (word: VocabularyItem) => {
    const e = engine.current;
    if (!e) return;
    field.current.delete(word.id!);
    setChoice(null);
    sfx("stomp");
    e.shoot(word.id!);
    onAnswer(word, true, word.text);
    say(word, true);
    right.current += 1;
    if (right.current >= questions) {
      e.retreat();
      onComplete();
    } else {
      e.clock.after(GAP_SECONDS, spawn);
    }
  };

  const onReach = useEvent((id: string) => {
    const word = field.current.get(id);
    if (!word) return;
    field.current.delete(id);
    // Mức dễ: từ đã bấm sai thì đã bị tính lỗi rồi
    if (!choice?.tried.length) onAnswer(word, false, text || undefined);
    setChoice(null);
    setText("");
    say(word, false);
    onLife(-1);
    engine.current?.clock.after(typing ? GAP_SECONDS : 2.6, spawn);
  });

  useEffect(() => {
    const seconds = world.seconds * tuning.time * (typing ? 1 : EASY_PACE);
    const e = new CastleEngine(world, seconds, { onReach });
    engine.current = e;
    field.current.clear();
    for (let i = 0; i < crowd(difficulty, level); i++) e.clock.after(0.4 + (i * seconds) / 3, spawn);
    return () => {
      engine.current = null;
    };
  }, [world, level, difficulty, tuning.time, typing, onReach, spawn]);

  // Gõ được ngay khi vào màn / bấm tiếp tục
  useEffect(() => {
    if (typing && !paused && !dead) input.current?.focus({ preventScroll: true });
  }, [typing, paused, dead]);

  useCanvasLoop(canvas, (c, w, h, dt) => {
    const e = engine.current;
    if (!e) return;
    if (!paused && !dead) e.update(dt);
    e.draw(c, w, h, tuning.lives - lives, calm);
  });

  const type = (value: string) => {
    if (paused || dead) return;
    setText(value);
    const typed = onlyLetters(value);
    if (!typed) return;
    const hit = [...(engine.current?.monsters ?? [])]
      .sort((a, b) => b.progress - a.progress)
      .find((m) => onlyLetters(field.current.get(m.id)?.text) === typed);
    if (!hit) return;
    setText("");
    defeat(field.current.get(hit.id)!);
  };

  const pick = (option: VocabularyItem) => {
    if (!choice || paused || dead || choice.tried.includes(option.id!)) return;
    if (option.id === choice.target.id) {
      defeat(choice.target);
      return;
    }
    if (choice.tried.length) sfx("wrong");
    else onAnswer(choice.target, false, option.text);
    setChoice({ ...choice, tried: [...choice.tried, option.id!] });
    engine.current?.surge(choice.target.id!);
  };

  useStageKeys(!paused && !dead && !typing, (key) => {
    const option = choice?.options[Number(key) - 1];
    if (!option) return false;
    pick(option);
    return true;
  });

  return (
    <Stage2D
      canvas={canvas}
      background={world.sky[0]}
      hud={
        <div className="flex w-full max-w-2xl flex-col items-center gap-2.5 px-3 py-3">
          {typing ? (
            <form
              className="flex w-full max-w-md flex-col items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                // Chữ đúng đã tự bắn khi gõ xong, còn tới đây là chưa khớp con nào
                if (text) setShaking((n) => n + 1);
                setText("");
              }}
            >
              <label htmlFor="castle-word" className="rounded-full bg-slate-950/75 px-4 py-1 text-sm font-semibold">
                {t("castle.type")}
              </label>
              <input
                key={shaking}
                id="castle-word"
                ref={input}
                autoFocus
                value={text}
                onChange={(e) => type(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className={cn(
                  "h-13 w-full rounded-2xl border-3 border-white bg-white px-4 text-center text-2xl font-bold text-slate-900 outline-none focus:ring-4 focus:ring-amber-300",
                  shaking > 0 && "game-shake",
                )}
              />
            </form>
          ) : (
            choice && (
              <>
                <div className="rounded-2xl bg-slate-950/75 px-5 py-2 text-center text-lg font-bold sm:text-xl">
                  {t("castle.pick", { meaning: shortMeaning(choice.target.meaning) })}
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
                  {choice.options.map((o, i) => (
                    <button
                      key={o.id}
                      type="button"
                      disabled={choice.tried.includes(o.id!)}
                      onClick={() => pick(o)}
                      style={{ backgroundColor: ASK_COLORS[i] }}
                      className="min-h-12 cursor-pointer rounded-xl border-2 border-white/70 px-2 py-1.5 text-base font-bold [overflow-wrap:anywhere] disabled:cursor-default disabled:line-through disabled:opacity-40 sm:text-lg"
                    >
                      {o.text}
                    </button>
                  ))}
                </div>
              </>
            )
          )}
          {!typing && !choice && feedback && <FeedbackPill feedback={feedback} />}
        </div>
      }
    >
      {typing && feedback && (
        <div
          key={`${feedback.word.id}-${feedback.correct}`}
          className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3"
        >
          <FeedbackPill feedback={feedback} />
        </div>
      )}
    </Stage2D>
  );
};
