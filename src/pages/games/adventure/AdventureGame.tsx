import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { Heart, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { ComponentType, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { GameShell, StatPill, StreakPill } from "../components/GameShell";
import { useDifficulty } from "../difficulty";
import { GameId, GameProps } from "../types";
import { useGameRun } from "../useGameRun";
import { isPlainKey } from "../utils";
import { LevelEnd } from "./LevelEnd";
import { LevelCard, LevelMap } from "./LevelMap";
import { createDeck, starsFor } from "./questions";
import { isMuted, setMuted, sfx } from "./sfx";
import { StageProps } from "./types";
import { useLevels } from "./useLevels";

const POINTS = 100;
const STREAK_BONUS = 20;

interface AdventureGameProps extends GameProps {
  gameId: GameId;
  levels: LevelCard[];
  Stage: ComponentType<StageProps>;
}

interface LevelRun {
  level: number;
  attempt: number;
  lives: number;
  answered: number;
  missed: VocabularyItem[];
  end: "won" | "lost" | null;
}

/** Khung chung của trò phiêu lưu: bản đồ màn → chơi → tổng kết màn; sân chơi do `Stage` đảm nhận. */
export const AdventureGame = ({
  gameId,
  levels,
  Stage,
  words,
  pool,
  onFinish,
  onExit,
}: AdventureGameProps) => {
  const { t } = useTranslation("games");
  const { tuning } = useDifficulty();
  const run = useGameRun(onFinish);
  const { stars, saveStars, isUnlocked } = useLevels(gameId);
  const [deck] = useState(() => createDeck(words));
  const [state, setState] = useState<LevelRun | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [mute, setMute] = useState(isMuted);
  const streak = useRef(0);

  const playing = !!state && !state.end;

  // Rời tab / cửa sổ thì tự tạm dừng
  useEffect(() => {
    if (!playing) return;
    const pause = () => setPaused(true);
    const onVisibility = () => document.hidden && pause();
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "p" && isPlainKey(e)) setPaused((p) => !p);
    };
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKey);
    };
  }, [playing]);

  // Để hiệu ứng thắng / nổ chạy xong rồi mới hiện bảng tổng kết
  const end = state?.end;
  useEffect(() => {
    if (!end) return;
    const id = setTimeout(() => setShowEnd(true), 1500);
    return () => clearTimeout(id);
  }, [end]);

  const startLevel = (level: number) => {
    streak.current = 0;
    setShowEnd(false);
    setPaused(false);
    setState((s) => ({
      level,
      attempt: (s?.attempt ?? 0) + 1,
      lives: tuning.lives,
      answered: 0,
      missed: [],
      end: null,
    }));
  };

  const answer = (word: VocabularyItem, correct: boolean, given?: string) => {
    streak.current = correct ? streak.current + 1 : 0;
    run.answer(word.id!, correct, POINTS + (streak.current - 1) * STREAK_BONUS, given);
    if (!correct) deck.again(word);
    sfx(correct ? "correct" : "wrong");
    setState((s) =>
      s && {
        ...s,
        answered: s.answered + (correct ? 1 : 0),
        missed: correct || s.missed.some((w) => w.id === word.id) ? s.missed : [...s.missed, word],
      },
    );
  };

  const changeLife = (delta: 1 | -1) => {
    if (!state || state.end) return;
    if (delta < 0 && state.lives === 1) sfx("lose");
    setState((s) => {
      if (!s || s.end) return s;
      const lives = Math.min(tuning.lives, s.lives + delta);
      return { ...s, lives, end: lives <= 0 ? "lost" : null };
    });
  };

  const levelStars = state ? starsFor(state.missed.length, levels[state.level].questions) : 0;

  const complete = () => {
    if (!state || state.end) return;
    saveStars(state.level, levelStars);
    sfx("win");
    setState((s) => s && { ...s, end: "won" });
  };

  const exit = async () => {
    setLeaving(true);
    await onExit();
    setLeaving(false);
  };

  const toggleMute = () => {
    setMuted(!mute);
    setMute(!mute);
  };

  const soundButton = (
    <Button
      variant="outline"
      size="icon-lg"
      onClick={toggleMute}
      aria-pressed={mute}
      aria-label={t(mute ? "level.unmute" : "level.mute")}
    >
      {mute ? <VolumeX /> : <Volume2 />}
    </Button>
  );

  if (!state) {
    return (
      <GameShell gameId={gameId} subtitle={t("level.pick")} onExit={exit} right={soundButton} width="wide">
        <LevelMap
          title={t(`${gameId}.mapTitle`)}
          help={t(`${gameId}.help`)}
          levels={levels}
          stars={stars}
          isUnlocked={isUnlocked}
          onPick={startLevel}
        />
      </GameShell>
    );
  }

  const info = levels[state.level];
  return (
    <GameShell
      gameId={gameId}
      subtitle={t("level.subtitle", { level: state.level + 1, name: info.name })}
      current={Math.min(state.answered, info.questions)}
      total={info.questions}
      progressLabel={t("level.progress", { done: Math.min(state.answered, info.questions), total: info.questions })}
      onExit={exit}
      width="stage"
      right={
        <>
          <StatPill tone="danger">
            {Array.from({ length: tuning.lives }, (_, i) => (
              <Heart key={i} className={cn(i < state.lives ? "fill-current" : "opacity-30")} />
            ))}
            <span className="sr-only">{t("challenge.lives", { count: state.lives })}</span>
          </StatPill>
          <span className="hidden sm:contents">
            <StreakPill streak={run.streak} />
          </span>
          <StatPill>{t("shell.points", { count: run.score })}</StatPill>
          <Button
            variant="outline"
            size="icon-lg"
            disabled={!playing}
            onClick={() => setPaused((p) => !p)}
            aria-label={t(paused ? "level.resume" : "level.pause")}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
          {soundButton}
        </>
      }
    >
      <Stage
        key={state.attempt}
        level={state.level}
        questions={info.questions}
        deck={deck}
        pool={pool}
        paused={playing && (paused || leaving)}
        dead={state.end === "lost"}
        lives={state.lives}
        onAnswer={answer}
        onLife={changeLife}
        onPoints={run.addPoints}
        onComplete={complete}
      />
      {playing && paused && !leaving && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/60 text-white backdrop-blur-sm">
          <h2 className="text-3xl font-bold">{t("level.paused")}</h2>
          <Button size="lg" className="game-solid" autoFocus onClick={() => setPaused(false)}>
            <Play />
            {t("level.resume")}
          </Button>
        </div>
      )}
      {state.end && showEnd && (
        <LevelEnd
          won={state.end === "won"}
          stars={levelStars}
          level={state.level + 1}
          score={run.score}
          missed={state.missed}
          hasNext={state.level + 1 < levels.length}
          onNext={() => startLevel(state.level + 1)}
          onRetry={() => startLevel(state.level)}
          onFinish={run.finish}
        />
      )}
    </GameShell>
  );
};
