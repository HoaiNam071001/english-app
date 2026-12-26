import { GUEST_INFO, STORAGE_KEY } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import useLocalStorage from "@/hooks/useLocalStorage";
import { useState } from "react";
import { GameId } from "../types";

/** Số sao từng màn của các trò phiêu lưu, lưu trên máy theo tài khoản. Màn sau mở khi màn trước có sao. */
export const useLevels = (gameId: GameId) => {
  const { userProfile } = useAuth();
  const { getStorage, setStorage } = useLocalStorage();
  const key = `${STORAGE_KEY.GAME_LEVELS}_${userProfile?.id ?? GUEST_INFO.id}`;
  const [stars, setStars] = useState<number[]>(() => getStorage(key)?.[gameId] ?? []);

  const saveStars = (level: number, value: number) => {
    const next = [...stars];
    next[level] = Math.max(next[level] ?? 0, value);
    setStars(next);
    setStorage(key, { ...(getStorage(key) ?? {}), [gameId]: next });
  };

  const isUnlocked = (level: number) => level === 0 || (stars[level - 1] ?? 0) > 0;

  return { stars, saveStars, isUnlocked };
};
