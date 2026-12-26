import { VocabularyItem } from "@/types";
import { useRef, useState } from "react";
import { speakWord } from "../speech";
import { Ask, makeAsk } from "./questions";
import { StageProps } from "./types";

export interface AskFeedback {
  correct: boolean;
  word: VocabularyItem;
}

/** Vòng hỏi – đáp chung của các sân chơi: rút từ, chấm, báo kết quả, trừ mạng, đếm đủ số câu. */
export const useAsk = (
  { questions, deck, pool, onAnswer, onLife }: StageProps,
  optionCount: number,
  englishOnly = true,
) => {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [feedback, setFeedback] = useState<AskFeedback | null>(null);
  const right = useRef(0);

  const next = () => {
    const q = makeAsk(deck.next(), pool, optionCount, englishOnly);
    setFeedback(null);
    setAsk(q);
    if (q.kind === "listen") void speakWord(q.word);
    return q;
  };

  /** `id` = đáp án đã chọn, null = hết giờ. `done` = đã trả lời đúng đủ số câu của màn. */
  const resolve = (id: string | null) => {
    if (!ask) return null;
    const { word, options } = ask;
    const correct = id === word.id;
    onAnswer(word, correct, options.find((o) => o.id === id)?.label);
    setFeedback({ correct, word });
    setAsk(null);
    window.setTimeout(() => void speakWord(word), 450);
    if (correct) right.current += 1;
    else onLife(-1);
    return { correct, done: right.current >= questions };
  };

  return { ask, feedback, next, resolve };
};
