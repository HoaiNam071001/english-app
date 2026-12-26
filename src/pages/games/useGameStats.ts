import { STORAGE_KEY } from "@/constants";
import useLocalStorage from "@/hooks/useLocalStorage";
import moment from "moment";
import { useCallback, useEffect, useState } from "react";
import { recordKey } from "./difficulty";
import { GameId, GameOutcome, GameStats } from "./types";

const today = () => moment().format("YYYY-MM-DD");

const emptyStats = (): GameStats => ({
  streakDays: 0,
  today: { date: today(), words: 0 },
  best: {},
  wrong: {},
  correctIn: {},
});

/** Số game khác nhau cần trả lời đúng liên tiếp trước khi gợi ý "Đã thuộc". */
export const LEARNED_AFTER_GAMES = 3;

/**
 * Thống kê chơi game, lưu localStorage theo từng tài khoản (khách dùng chung 1 khoá).
 * Dữ liệu này chỉ để ưu tiên từ và hiện chuỗi ngày, mất cũng không ảnh hưởng từ vựng.
 */
export const useGameStats = (userId: string) => {
  const { getStorage, setStorage } = useLocalStorage();
  const key = `${STORAGE_KEY.GAME_STATS}_${userId}`;

  const read = useCallback((): GameStats => {
    const saved = getStorage(key) as GameStats | null;
    const stats = { ...emptyStats(), ...(saved ?? {}) };
    if (stats.today.date !== today()) stats.today = { date: today(), words: 0 };
    return stats;
  }, [getStorage, key]);

  const [stats, setStats] = useState<GameStats>(read);
  useEffect(() => setStats(read()), [read]);

  /** Ghi kết quả 1 lượt; trả về điểm cao cũ để màn kết quả báo kỷ lục. */
  const record = useCallback(
    (outcome: GameOutcome) => {
      const prev = read();
      const next: GameStats = {
        ...prev,
        wrong: { ...prev.wrong },
        correctIn: { ...prev.correctIn },
        best: { ...prev.best },
      };

      const d = today();
      if (prev.lastPlayed !== d) {
        const yesterday = moment().subtract(1, "day").format("YYYY-MM-DD");
        next.streakDays = prev.lastPlayed === yesterday ? prev.streakDays + 1 : 1;
        next.lastPlayed = d;
      }

      const ids = new Set(outcome.answers.map((a) => a.wordId));
      next.today = { date: d, words: prev.today.words + ids.size };

      // Mỗi từ tính 1 lần cho lượt này: sai ít nhất 1 lần = sai.
      const wrongIds = new Set(
        outcome.answers.filter((a) => !a.correct).map((a) => a.wordId),
      );
      ids.forEach((id) => {
        if (wrongIds.has(id)) {
          next.wrong[id] = (next.wrong[id] ?? 0) + 1;
          delete next.correctIn[id];
        } else {
          const left = (next.wrong[id] ?? 0) - 1;
          if (left > 0) next.wrong[id] = left;
          else delete next.wrong[id];
          const games = new Set<GameId>(next.correctIn[id] ?? []);
          games.add(outcome.gameId);
          next.correctIn[id] = Array.from(games);
        }
      });

      const bestKey = recordKey(outcome.gameId, outcome.difficulty);
      const prevBest = prev.best[bestKey] ?? 0;
      if (outcome.score > prevBest) next.best[bestKey] = outcome.score;

      setStorage(key, next);
      setStats(next);
      return { prevBest };
    },
    [key, read, setStorage],
  );

  return { stats, record };
};
