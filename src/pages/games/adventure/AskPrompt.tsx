import { cn } from "@/lib/utils";
import { Volume2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { speakWord } from "../speech";
import { findBlank, phoneticText, shortMeaning } from "../utils";
import { Ask } from "./questions";

/** Phần đề bài của 1 câu hỏi, dùng cho cả HUD của trò 3D lẫn khung câu hỏi của trò 2D. */
export const AskPrompt = ({ ask, compact = false }: { ask: Ask; compact?: boolean }) => {
  const { t } = useTranslation("games");
  const { word, kind } = ask;
  const big = cn("font-bold leading-tight break-words", compact ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl");
  const blank = kind === "fill" ? findBlank(word) : null;

  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <div className="text-xs font-medium sm:text-[13px]">{t(`ask.${kind}`)}</div>
      {kind === "word" && <div className={big}>{shortMeaning(word.meaning)}</div>}
      {kind === "meaning" && (
        <>
          <div className={big}>{word.text}</div>
          {phoneticText(word) && <div className="text-sm">{phoneticText(word)}</div>}
        </>
      )}
      {kind === "listen" && (
        <button
          type="button"
          onClick={() => speakWord(word)}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-5 font-semibold text-slate-900 hover:bg-slate-100"
        >
          <Volume2 className="size-5" />
          {t("ask.replay")}
        </button>
      )}
      {blank && (
        <>
          <p className={cn("font-medium leading-snug", compact ? "text-base sm:text-lg" : "text-lg sm:text-xl")}>
            {blank.before}
            <span className="mx-1 inline-block min-w-16 border-b-[3px] border-current" aria-label={t("fill.blank")} />
            {blank.after}
          </p>
          <div className="text-sm">{shortMeaning(word.meaning)}</div>
        </>
      )}
      {kind === "image" && (
        <img
          src={word.imageUrl}
          alt=""
          className={cn("rounded-lg border-2 border-white/70 object-cover", compact ? "h-20 w-28" : "h-36 w-48")}
        />
      )}
    </div>
  );
};
