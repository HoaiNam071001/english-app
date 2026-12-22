import { AccentType, PhoneticItem, VocabularyItem } from "@/types";
import { playAudio } from "@/utils/audio";

/** Chọn file phát âm đúng giọng, nếu không có thì để trình duyệt tự đọc theo giọng đó. */
export const speakWord = (
  w: VocabularyItem,
  accent?: AccentType,
  rate = 1,
) => {
  const list: PhoneticItem[] = w.phonetics ?? [];
  const ph = accent
    ? list.find((p) => p.accent === accent && p.audio)
    : list.find((p) => p.audio);
  return playAudio(ph?.audio, w.text, accent ?? ph?.accent, rate);
};
