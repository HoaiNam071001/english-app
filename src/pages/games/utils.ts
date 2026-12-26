import { VocabularyItem } from "@/types";
import { GameStats } from "./types";

export const shuffle = <T,>(arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const chunk = <T,>(arr: readonly T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

/** Chia đều thành các nhóm tối đa `max` phần tử, tránh nhóm cuối chỉ còn 1–2 từ (7 → 4 + 3). */
export const evenChunks = <T,>(arr: readonly T[], max: number): T[][] => {
  const groups = Math.ceil(arr.length / max);
  return Array.from({ length: groups }, (_, g) =>
    arr.slice(
      Math.round((g * arr.length) / groups),
      Math.round(((g + 1) * arr.length) / groups),
    ),
  );
};

export const norm = (s = "") => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Nghĩa có thể nhiều dòng: lấy dòng đầu tiên có chữ để làm đáp án ngắn gọn. */
export const shortMeaning = (meaning = "") =>
  meaning
    .split("\n")
    .map((s) => s.trim())
    .find(Boolean) ?? "";

export const hasMeaning = (w: VocabularyItem) =>
  !!w.id && !!w.text?.trim() && !!shortMeaning(w.meaning);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface ExampleBlank {
  before: string;
  answer: string;
  after: string;
}

/**
 * Tìm từ trong câu ví dụ để đục lỗ. Chấp nhận cả dạng biến đổi đơn giản
 * (negotiate → negotiating, study → studies) bằng cách thử thêm gốc từ.
 */
export const findBlank = (w: VocabularyItem): ExampleBlank | null => {
  const target = w.text?.trim();
  if (!w.example || !target) return null;

  const stems = Array.from(
    new Set([target, target.replace(/e$/i, ""), target.replace(/y$/i, "i")]),
  )
    .filter((s) => s.length >= 3)
    .sort((a, b) => b.length - a.length)
    .map(escapeRe);

  const re = new RegExp(`(^|[^\\p{L}])((?:${stems.join("|")})\\p{L}*)`, "iu");
  for (const line of w.example.split("\n")) {
    const m = re.exec(line);
    if (m) {
      const start = m.index + m[1].length;
      return {
        before: line.slice(0, start),
        answer: m[2],
        after: line.slice(start + m[2].length),
      };
    }
  }
  return null;
};

const SENTENCE_MIN = 3;
const SENTENCE_MAX = 14;

/** Câu ví dụ đầu tiên có chứa từ và đủ ngắn để xếp lại, tách sẵn theo khoảng trắng. */
export const sentenceTokens = (w: VocabularyItem): string[] | null => {
  const sentences = (w.example ?? "").replace(/([.!?]["”’']?)\s+/g, "$1\n").split("\n");
  for (const example of sentences) {
    const tokens = example.trim().split(/\s+/).filter(Boolean);
    if (tokens.length < SENTENCE_MIN || tokens.length > SENTENCE_MAX) continue;
    if (findBlank({ ...w, example })) return tokens;
  }
  return null;
};

/** Chỉ giữ chữ cái a–z, viết thường. */
export const onlyLetters = (s = "") => s.toLowerCase().replace(/[^a-z]/g, "");

/** Từ giấu được vào bảng chữ: 3–10 chữ cái sau khi bỏ khoảng trắng / gạch nối. */
export const isGridWord = (w: VocabularyItem) => {
  const t = w.text?.trim() ?? "";
  return /^[a-zA-Z' -]+$/.test(t) && onlyLetters(t).length >= 3 && onlyLetters(t).length <= 10;
};

/** Từ xếp chữ được: chỉ gồm chữ cái và khoảng trắng / gạch nối / nháy, 3–18 ký tự. */
export const isScramblable = (w: VocabularyItem) => {
  const t = w.text?.trim() ?? "";
  if (!/^[a-zA-Z' -]{3,18}$/.test(t)) return false;
  return t.replace(/[^a-zA-Z]/g, "").length >= 3;
};

/** Lấy n đáp án nhiễu khác `target` (khác nhau theo `key`), ưu tiên cùng từ loại. */
export const pickDistractors = (
  target: VocabularyItem,
  pool: VocabularyItem[],
  n: number,
  key: (w: VocabularyItem) => string,
): VocabularyItem[] => {
  const seen = new Set([norm(key(target))]);
  const pos = new Set(target.partOfSpeech ?? []);
  const samePos = (w: VocabularyItem) =>
    (w.partOfSpeech ?? []).some((p) => pos.has(p)) ? 0 : 1;

  const candidates = shuffle(pool.filter((w) => w.id !== target.id)).sort(
    (a, b) => samePos(a) - samePos(b),
  );

  const out: VocabularyItem[] = [];
  for (const w of candidates) {
    const k = norm(key(w));
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(w);
    if (out.length === n) break;
  }
  return out;
};

/** Chọn từ cho lượt chơi: ưu tiên từ chưa thuộc và hay sai nếu được bật. */
export const buildSession = (
  candidates: VocabularyItem[],
  count: number,
  preferWeak: boolean,
  stats: GameStats,
): VocabularyItem[] => {
  const mixed = shuffle(candidates);
  if (!preferWeak) return mixed.slice(0, count);
  const weight = (w: VocabularyItem) =>
    (w.isLearned ? 0 : 3) + Math.min(stats.wrong[w.id!] ?? 0, 5);
  // sort ổn định trên mảng đã xáo -> cùng mức ưu tiên vẫn ngẫu nhiên
  return mixed.sort((a, b) => weight(b) - weight(a)).slice(0, count);
};

export const formatDuration = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
};

/** Chỉ bắt phím khi không có phím bổ trợ và không gõ trong ô nhập. */
export const isPlainKey = (e: KeyboardEvent) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  const el = e.target as HTMLElement | null;
  return !(
    el &&
    (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)
  );
};

export const phoneticText = (w: VocabularyItem) =>
  w.phonetics?.find((p) => p.text)?.text ?? "";
