import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VocabularyItem } from "@/types";
import { RotateCcw, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DIFFICULTIES, Difficulty, DIFFICULTY_STYLE } from "../difficulty";
import { gameVars } from "../meta";
import { LEARNED_AFTER_GAMES } from "../useGameStats";
import { GameOutcome, GameStats } from "../types";
import { formatDuration, phoneticText, shortMeaning } from "../utils";
import { Confetti } from "./Confetti";
import { GameArt } from "./GameArt";
import { SpeakButton } from "./GameShell";

interface GameResultProps {
  outcome: GameOutcome;
  words: VocabularyItem[];
  stats: GameStats;
  prevBest: number;
  onReplay: (words: VocabularyItem[]) => void;
  onHarder: (difficulty: Difficulty) => void;
  onBack: () => void;
  onMarkLearned: (ids: string[]) => Promise<void>;
}

const RING_R = 56;
const RING_C = 2 * Math.PI * RING_R;

export const GameResult = ({
  outcome,
  words,
  stats,
  prevBest,
  onReplay,
  onHarder,
  onBack,
  onMarkLearned,
}: GameResultProps) => {
  const { t } = useTranslation("games");

  // Gộp theo từ: sai ít nhất 1 lần = sai, giữ đáp án sai đầu tiên
  const byWord = useMemo(() => {
    const m = new Map<string, { correct: boolean; given?: string }>();
    outcome.answers.forEach((a) => {
      const cur = m.get(a.wordId);
      if (!cur) m.set(a.wordId, { correct: a.correct, given: a.given });
      else if (cur.correct && !a.correct) m.set(a.wordId, { correct: false, given: a.given });
    });
    return m;
  }, [outcome.answers]);

  const wordById = useMemo(() => new Map(words.map((w) => [w.id!, w])), [words]);
  const total = byWord.size;
  const right = Array.from(byWord.values()).filter((v) => v.correct).length;
  const pct = total ? Math.round((right / total) * 100) : 0;

  const wrong = Array.from(byWord.entries())
    .filter(([, v]) => !v.correct)
    .flatMap(([id, v]) => {
      const word = wordById.get(id);
      return word ? [{ word, given: v.given }] : [];
    });

  const learnable = useMemo(
    () =>
      Array.from(byWord.entries())
        .filter(([id, v]) => v.correct && (stats.correctIn[id]?.length ?? 0) >= LEARNED_AFTER_GAMES)
        .map(([id]) => wordById.get(id))
        .filter((w): w is VocabularyItem => !!w && !w.isLearned),
    [byWord, stats.correctIn, wordById],
  );

  const [unchecked, setUnchecked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const toMark = learnable.filter((w) => !unchecked.includes(w.id!) && !savedIds.includes(w.id!));

  const harder =
    total > 0 && pct >= 80 ? DIFFICULTIES[DIFFICULTIES.indexOf(outcome.difficulty) + 1] : undefined;
  const isRecord = outcome.score > 0 && outcome.score > prevBest;
  const headline =
    pct === 100 ? t("result.perfect") : pct >= 80 ? t("result.great") : pct >= 50 ? t("result.good") : t("result.keepGoing");

  const mark = async () => {
    const ids = toMark.map((w) => w.id!);
    setSaving(true);
    try {
      await onMarkLearned(ids);
      setSavedIds((s) => [...s, ...ids]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={gameVars(outcome.gameId)} className="max-w-6xl mx-auto py-8 flex flex-col gap-6">
      {total > 0 && pct >= 80 && <Confetti />}
      <section
        aria-label={t("result.summaryLabel")}
        className="game-tint relative overflow-hidden rounded-3xl border-2 p-7 pt-8 flex flex-wrap items-center gap-7"
      >
        <div aria-hidden="true" className="game-gradient absolute inset-x-0 top-0 h-2" />
        <svg
          role="img"
          aria-label={t("result.ringLabel", { right, total, pct })}
          width="132"
          height="132"
          viewBox="0 0 132 132"
          className="shrink-0"
        >
          <circle cx="66" cy="66" r={RING_R} fill="none" strokeWidth="14" stroke="var(--g-from)" opacity="0.3" />
          <circle
            cx="66"
            cy="66"
            r={RING_R}
            fill="none"
            strokeWidth="14"
            strokeLinecap="round"
            stroke="var(--g-to)"
            strokeDasharray={`${(RING_C * pct) / 100} ${RING_C}`}
            transform="rotate(-90 66 66)"
          />
          <text x="66" y="66" textAnchor="middle" className="fill-foreground text-[28px] font-bold">
            {pct}%
          </text>
          <text x="66" y="88" textAnchor="middle" className="fill-muted-foreground text-xs">
            {t("result.rightOf", { right, total })}
          </text>
        </svg>

        <div className="flex-1 basis-80 min-w-0 flex flex-col gap-3.5">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5 text-sm font-semibold">
              <span className="game-gradient w-16 rounded-lg overflow-hidden">
                <GameArt id={outcome.gameId} className="block w-full" />
              </span>
              {t(`game.${outcome.gameId}.name`)}
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs text-white", DIFFICULTY_STYLE[outcome.difficulty])}>
                {t(`difficulty.${outcome.difficulty}`)}
              </span>
            </div>
            <h1 className="text-3xl font-bold">
              {headline}
              {isRecord && prevBest > 0 && ` ${t("result.newRecord")}`}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {[
              {
                v: outcome.score.toLocaleString(),
                l: prevBest ? t("result.scoreWithBest", { best: prevBest.toLocaleString() }) : t("result.score"),
              },
              { v: String(outcome.bestStreak), l: t("result.bestStreak") },
              { v: formatDuration(outcome.durationMs), l: t("result.time") },
              { v: t("hub.days", { count: stats.streakDays }), l: t("hub.streak") },
            ].map((s) => (
              <div key={s.l} className="bg-card border rounded-lg px-3.5 py-2.5 min-w-28">
                <div className="text-xl font-bold tabular-nums">{s.v}</div>
                <div className="text-xs text-muted-foreground">{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 min-w-56">
          {wrong.length > 0 && (
            <Button size="lg" onClick={() => onReplay(wrong.map((x) => x.word))}>
              <RotateCcw />
              {t("result.replayWrong", { count: wrong.length })}
            </Button>
          )}
          {harder && (
            <Button size="lg" className={cn("text-white", DIFFICULTY_STYLE[harder])} onClick={() => onHarder(harder)}>
              <TrendingUp />
              {t("result.harder", { level: t(`difficulty.${harder}`) })}
            </Button>
          )}
          <Button size="lg" variant={wrong.length || harder ? "outline" : "default"} onClick={() => onReplay(words)}>
            {t("result.playAgain")}
          </Button>
          <Button size="lg" variant="outline" onClick={onBack}>
            {t("result.otherGame")}
          </Button>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section
          aria-label={t("result.reviewTitle")}
          className="flex-[999_1_520px] min-w-0 rounded-xl border bg-card shadow-sm p-6 flex flex-col gap-3.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">{t("result.reviewTitle")}</h2>
            {wrong.length > 0 && (
              <span className="text-[13px] text-muted-foreground">{t("result.reviewNote")}</span>
            )}
          </div>
          {wrong.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">{t("result.noMistakes")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead>
                  <tr className="text-left text-xs font-medium text-muted-foreground border-b">
                    <th className="py-2.5 pr-3 font-medium">{t("result.colWord")}</th>
                    <th className="py-2.5 pr-3 font-medium">{t("result.colMeaning")}</th>
                    <th className="py-2.5 pr-3 font-medium">{t("result.colGiven")}</th>
                    <th className="py-2.5 w-11">
                      <span className="sr-only">{t("result.colListen")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {wrong.map(({ word, given }) => (
                    <tr key={word.id} className="border-b last:border-0">
                      <td className="py-3 pr-3">
                        <div className="font-bold">{word.text}</div>
                        <div className="text-xs text-muted-foreground">
                          {[phoneticText(word), word.partOfSpeech?.[0]].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className="py-3 pr-3">{shortMeaning(word.meaning)}</td>
                      <td className="py-3 pr-3 text-red-700 dark:text-red-400">{given || "—"}</td>
                      <td className="py-3">
                        <SpeakButton word={word} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {(learnable.length > 0 || savedIds.length > 0) && (
          <section
            aria-label={t("result.learnedTitle", { count: learnable.length })}
            className="flex-[1_1_320px] min-w-0 rounded-xl border border-green-300 bg-green-50 dark:border-green-500/30 dark:bg-green-500/10 p-6 flex flex-col gap-3.5"
          >
            <div>
              <h2 className="text-lg font-semibold text-green-900 dark:text-green-200">
                {t("result.learnedTitle", { count: learnable.length })}
              </h2>
              <p className="text-[13px] leading-5 text-green-800 dark:text-green-300 mt-1">
                {t("result.learnedText", { count: LEARNED_AFTER_GAMES })}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {learnable.map((w) => {
                const saved = savedIds.includes(w.id!);
                return (
                  <label
                    key={w.id}
                    className="flex items-center gap-3 min-h-11 px-3 rounded-lg bg-background border border-green-200 dark:border-green-500/20 cursor-pointer text-[15px]"
                  >
                    <input
                      type="checkbox"
                      className="size-4.5 accent-green-700"
                      checked={saved || !unchecked.includes(w.id!)}
                      disabled={saved}
                      onChange={(e) =>
                        setUnchecked((u) =>
                          e.target.checked ? u.filter((x) => x !== w.id) : [...u, w.id!],
                        )
                      }
                    />
                    <strong>{w.text}</strong>
                    <span className="text-muted-foreground truncate">{shortMeaning(w.meaning)}</span>
                    {saved && (
                      <span className="ml-auto text-xs font-semibold text-green-700 dark:text-green-400">
                        {t("result.saved")}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
            <Button
              size="lg"
              className="bg-green-700 hover:bg-green-800 text-white"
              disabled={!toMark.length || saving}
              onClick={mark}
            >
              {toMark.length ? t("result.markLearned", { count: toMark.length }) : t("result.pickOne")}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
};
