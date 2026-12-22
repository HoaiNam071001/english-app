import { SkeletonBox } from "@/components/ui/skeleton";
import { GUEST_INFO, STORAGE_KEY } from "@/constants";
import { TopicProvider } from "@/contexts/TopicContext";
import { useAuth } from "@/hooks/useAuth";
import { useConfirm } from "@/hooks/useConfirm";
import useLocalStorage from "@/hooks/useLocalStorage";
import { useTopics } from "@/hooks/useTopics";
import { useVocabulary } from "@/hooks/useVocabulary";
import { appShellSkeleton } from "@/lib/skeleton";
import { VocabularyItem } from "@/types";
import { ComponentType, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FillBlankGame } from "./components/FillBlankGame";
import { ALL_TOPICS, GameHub, GameSettings } from "./components/GameHub";
import { GameResult } from "./components/GameResult";
import { ListenGame } from "./components/ListenGame";
import { MatchGame } from "./components/MatchGame";
import { QuizGame } from "./components/QuizGame";
import { ScrambleGame } from "./components/ScrambleGame";
import { getGameMeta } from "./meta";
import { GameId, GameOutcome, GameProps } from "./types";
import { useGameStats } from "./useGameStats";
import { buildSession, hasMeaning } from "./utils";

const ChallengeGame = (p: GameProps) => <QuizGame {...p} challenge />;

const GAME_COMPONENTS: Record<GameId, ComponentType<GameProps>> = {
  match: MatchGame,
  quiz: QuizGame,
  listen: ListenGame,
  scramble: ScrambleGame,
  fill: FillBlankGame,
  challenge: ChallengeGame,
};

const DEFAULT_SETTINGS: GameSettings = { topicId: ALL_TOPICS, count: 20, preferWeak: true };

type Screen =
  | { name: "hub" }
  | { name: "play"; game: GameId; words: VocabularyItem[]; run: number }
  | { name: "result"; game: GameId; words: VocabularyItem[]; outcome: GameOutcome; prevBest: number };

const GamesContent = () => {
  const { t } = useTranslation("games");
  const { userProfile } = useAuth();
  const { confirm } = useConfirm();
  const { getStorage, setStorage } = useLocalStorage();
  const { topics } = useTopics();
  const { allWords, fetchAllWords, isLoaded, bulkMarkLearned } = useVocabulary();
  const { stats, record } = useGameStats(userProfile?.id ?? GUEST_INFO.id);

  const [settings, setSettings] = useState<GameSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...(getStorage(STORAGE_KEY.GAME_SETTINGS) ?? {}),
  }));
  const [screen, setScreen] = useState<Screen>({ name: "hub" });

  useEffect(() => {
    fetchAllWords(false);
    // chỉ tải 1 lần khi vào trang / đổi tài khoản (dùng cache nếu đã có)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.id]);

  const changeSettings = (s: GameSettings) => {
    setSettings(s);
    setStorage(STORAGE_KEY.GAME_SETTINGS, s);
  };

  // Chủ đề đã bị xoá -> quay về "Tất cả"
  const topicId = topics.some((tp) => tp.id === settings.topicId) ? settings.topicId : ALL_TOPICS;

  const pool = useMemo(() => allWords.filter(hasMeaning), [allWords]);
  const candidates = useMemo(
    () => (topicId === ALL_TOPICS ? pool : pool.filter((w) => w.topicId === topicId)),
    [pool, topicId],
  );
  const weakWords = useMemo(
    () =>
      pool
        .filter((w) => !w.isLearned && (stats.wrong[w.id!] ?? 0) > 0)
        .sort((a, b) => (stats.wrong[b.id!] ?? 0) - (stats.wrong[a.id!] ?? 0)),
    [pool, stats.wrong],
  );

  const start = useCallback(
    (game: GameId, explicit?: VocabularyItem[]) => {
      const meta = getGameMeta(game);
      const eligible = (explicit ?? candidates).filter(meta.eligible);
      const words = explicit
        ? eligible
        : game === "challenge"
          ? eligible // thử thách tự xáo và lặp lại tới khi hết giờ
          : buildSession(eligible, settings.count, settings.preferWeak, stats);
      if (words.length < meta.minWords) return;
      setScreen((s) => ({ name: "play", game, words, run: (s.name === "play" ? s.run : 0) + 1 }));
    },
    [candidates, settings.count, settings.preferWeak, stats],
  );

  const finish = useCallback(
    (game: GameId, words: VocabularyItem[]) => (o: Omit<GameOutcome, "gameId">) => {
      const outcome = { ...o, gameId: game };
      const { prevBest } = record(outcome);
      setScreen({ name: "result", game, words, outcome, prevBest });
    },
    [record],
  );

  const onFinish = useMemo(
    () => (screen.name === "play" ? finish(screen.game, screen.words) : undefined),
    [screen, finish],
  );

  const exitGame = async () => {
    const ok = await confirm({
      title: t("exit.title"),
      message: t("exit.message"),
      confirmText: t("exit.confirm"),
      cancelText: t("exit.cancel"),
    });
    if (ok) setScreen({ name: "hub" });
  };

  if (!isLoaded && !allWords.length) {
    return <SkeletonBox instance={appShellSkeleton} className="h-full" />;
  }

  if (screen.name === "play") {
    const Game = GAME_COMPONENTS[screen.game];
    return (
      <Game
        key={screen.run}
        words={screen.words}
        pool={pool}
        onFinish={onFinish!}
        onExit={exitGame}
      />
    );
  }

  if (screen.name === "result") {
    return (
      <GameResult
        outcome={screen.outcome}
        words={screen.words}
        stats={stats}
        prevBest={screen.prevBest}
        onReplay={(words) => start(screen.game, words)}
        onBack={() => setScreen({ name: "hub" })}
        onMarkLearned={(ids) => bulkMarkLearned(ids, true)}
      />
    );
  }

  return (
    <GameHub
      topics={topics}
      settings={{ ...settings, topicId }}
      onSettingsChange={changeSettings}
      candidates={candidates}
      poolSize={pool.length}
      weakWords={weakWords}
      stats={stats}
      onStart={start}
    />
  );
};

const GamesPage = () => {
  const { userProfile } = useAuth();
  return (
    <TopicProvider userId={userProfile?.id ?? null}>
      <GamesContent />
    </TopicProvider>
  );
};

export default GamesPage;
