import { VocabularyItem } from "@/types";
import { findBlank, pickDistractors, shortMeaning, shuffle } from "../utils";

/**
 * Kiểu câu hỏi trong các trò phiêu lưu:
 * meaning: thấy từ → chọn nghĩa; các kiểu còn lại đều chọn từ tiếng Anh
 * (từ nghĩa, từ âm thanh, từ câu bị đục lỗ, từ ảnh).
 */
export type AskKind = "meaning" | "word" | "listen" | "fill" | "image";

export interface Ask {
  word: VocabularyItem;
  kind: AskKind;
  options: { id: string; label: string }[];
}

/** Màu đáp án trên sân 3D: đủ đậm cho chữ trắng, tránh đỏ / xanh lá. */
export const ASK_COLORS = ["#0369a1", "#6d28d9", "#b45309", "#be185d"];

const isSpeakable = (w: VocabularyItem) => /[a-z]/i.test(w.text);

/** `englishOnly`: đáp án phải là từ tiếng Anh (vừa với bảng tên trên cổng 3D). */
export const makeAsk = (
  word: VocabularyItem,
  pool: VocabularyItem[],
  optionCount: number,
  englishOnly = false,
): Ask => {
  const kinds: AskKind[] = ["word"];
  if (!englishOnly) kinds.push("meaning");
  if (isSpeakable(word)) kinds.push("listen");
  if (findBlank(word)) kinds.push("fill");
  if (word.imageUrl) kinds.push("image");
  const kind = shuffle(kinds)[0];

  const label = (w: VocabularyItem) => (kind === "meaning" ? shortMeaning(w.meaning) : w.text.trim());
  const options = shuffle([word, ...pickDistractors(word, pool, optionCount - 1, label)]).map(
    (w) => ({ id: w.id!, label: label(w) }),
  );
  return { word, kind, options };
};

export interface WordDeck {
  next: () => VocabularyItem;
  /** Trả lời sai: cho từ này quay lại sau vài câu. */
  again: (w: VocabularyItem) => void;
}

/** Bộ bài từ vựng: phát lần lượt, hết thì xáo lại, tránh lặp ngay từ vừa hỏi. */
export const createDeck = (words: VocabularyItem[]): WordDeck => {
  let queue = shuffle(words);
  let last: VocabularyItem | undefined;
  return {
    next: () => {
      if (!queue.length) {
        queue = shuffle(words);
        if (queue.length > 1 && queue[0].id === last?.id) queue.push(queue.shift()!);
      }
      last = queue.shift()!;
      return last;
    },
    again: (w) => {
      queue = queue.filter((x) => x.id !== w.id);
      while (queue.length < 2 && words.length > 2) {
        const extra = shuffle(words).find((x) => x.id !== w.id && !queue.includes(x));
        if (!extra) break;
        queue.push(extra);
      }
      queue.splice(2, 0, w);
    },
  };
};

/** Số sao của 1 màn, tính theo số câu sai. */
export const starsFor = (wrong: number, questions: number) =>
  wrong === 0 ? 3 : wrong <= Math.ceil(questions / 3) ? 2 : 1;
