import { cn } from "@/lib/utils";
import { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { shortMeaning } from "../utils";
import { AskPrompt } from "./AskPrompt";
import { Ask, ASK_COLORS } from "./questions";
import { AskFeedback } from "./useAsk";

export const FeedbackPill = ({ feedback: { correct, word } }: { feedback: AskFeedback }) => {
  const { t } = useTranslation("games");
  return (
    <div
      role="status"
      className={cn(
        "game-pop max-w-lg rounded-2xl px-6 py-3 text-center text-white shadow-lg",
        correct ? "bg-green-700" : "bg-red-700",
      )}
    >
      <div className="text-sm font-medium">{t(correct ? "ask.right" : "ask.wrong")}</div>
      <div className="text-xl font-bold break-words">
        {word.text} · {shortMeaning(word.meaning)}
      </div>
    </div>
  );
};

interface AskHudProps {
  ask: Ask | null;
  feedback: AskFeedback | null;
  colors?: string[];
  /** Đáp án đang được chọn (chưa chốt). */
  picked?: number | null;
  onPick?: (index: number) => void;
  className?: string;
  /** Đặt giữa đề bài và đáp án, vd. thanh giờ. */
  children?: ReactNode;
}

/** Bảng câu hỏi phủ phía trên sân chơi: đề bài, các ô đáp án, rồi thông báo đúng / sai. */
export const AskHud = ({
  ask,
  feedback,
  colors = ASK_COLORS,
  picked = null,
  onPick,
  className,
  children,
}: AskHudProps) => {
  const { t } = useTranslation("games");
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2.5 p-3 text-white [&_button]:pointer-events-auto",
        className,
      )}
    >
      {ask && (
        <>
          <section
            aria-label={t("shell.questionLabel")}
            className="game-pop max-w-xl rounded-2xl border border-white/25 bg-slate-950/75 px-5 py-3 backdrop-blur-sm"
          >
            <AskPrompt ask={ask} compact />
          </section>
          {children && <div className="w-full max-w-xl">{children}</div>}
          {onPick && (
            <div
              className={cn(
                "grid w-full max-w-2xl gap-2",
                ask.options.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3",
              )}
            >
              {ask.options.map((o, i) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={picked === i}
                  // Bấm chuột không giữ focus, để Space sau đó vẫn là phím của trò chơi
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onPick(i)}
                  style={{ backgroundColor: colors[i] }}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-xl border-2 px-2 py-1.5 text-sm font-bold break-words [overflow-wrap:anywhere] sm:text-lg",
                    picked === i ? "border-white ring-4 ring-white/60" : "border-white/50",
                    picked !== null && picked !== i && "brightness-50",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {feedback && <FeedbackPill feedback={feedback} />}
    </div>
  );
};
