import { GUEST_INFO, STORAGE_KEY } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import useLocalStorage from "@/hooks/useLocalStorage";
import { useState } from "react";
import { DIFFICULTIES, recordKey, useDifficulty } from "../difficulty";
import { GameId } from "../types";

/**
 * Số sao từng màn của các trò phiêu lưu, lưu trên máy theo tài khoản và tính riêng từng độ khó.
 * Màn sau mở khi màn trước đã có sao ở bất kỳ độ khó nào.
 */
export const useLevels = (gameId: GameId) => {
  const { userProfile } = useAuth();
  const { getStorage, setStorage } = useLocalStorage();
  const key = `${STORAGE_KEY.GAME_LEVELS}_${userProfile?.id ?? GUEST_INFO.id}`;
  const { difficulty } = useDifficulty();
  const [all, setAll] = useState<Record<string, number[]>>(() => getStorage(key) ?? {});
  const starsKey = recordKey(gameId, difficulty);
  const stars = all[starsKey] ?? [];

  const saveStars = (level: number, value: number) => {
    const next = [...stars];
    next[level] = Math.max(next[level] ?? 0, value);
    const saved = { ...all, [starsKey]: next };
    setAll(saved);
    setStorage(key, saved);
  };

  const isUnlocked = (level: number) => 
    level === 0 || DIFFICULTIES.some((d) => (all[recordKey(gameId, d)]?.[level - 1] ?? 0) > 0);

  return { stars, saveStars, isUnlocked };
};
