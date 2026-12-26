import { useCallback, useEffect, useRef, useState } from "react";
import { GameAnswer, GameProps } from "./types";

/** Phần chung của 1 lượt chơi: ghi đáp án, cộng điểm, đếm chuỗi đúng và kết thúc đúng 1 lần. */
export const useGameRun = (onFinish: GameProps["onFinish"]) => {
  const [startedAt] = useState(() => Date.now());
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);

  const answers = useRef<GameAnswer[]>([]);
  // Bản mới nhất của điểm / chuỗi, để finish() gọi ngay sau answer() vẫn ra đúng số
  const live = useRef({ streak: 0, best: 0, score: 0 });
  const finished = useRef(false);

  const answer = useCallback(
    (wordId: string, correct: boolean, points = 0, given?: string) => {
      const l = live.current;
      answers.current.push({ wordId, correct, given: correct ? undefined : given });
      l.streak = correct ? l.streak + 1 : 0;
      l.best = Math.max(l.best, l.streak);
      if (correct) l.score += points;
      setStreak(l.streak);
      setScore(l.score);
    },
    [],
  );

  /** Điểm thưởng ngoài câu hỏi (nhặt xu, hạ quái…). */
  const addPoints = useCallback((points: number) => {
    live.current.score += points;
    setScore(live.current.score);
  }, []);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onFinish({
      answers: answers.current,
      score: live.current.score,
      bestStreak: live.current.best,
      durationMs: Date.now() - startedAt,
    });
  }, [onFinish, startedAt]);

  return { startedAt, streak, score, answer, addPoints, finish };
};

/** Thời gian đã chơi, cập nhật mỗi giây. */
export const useElapsed = (startedAt: number) => {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return elapsed;
};
