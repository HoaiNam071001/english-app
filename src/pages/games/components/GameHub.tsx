import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { TopicItem, VocabularyItem } from "@/types";
import { Check, Flame, RotateCcw, Trophy } from "lucide-react";
import moment from "moment";
import { ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { DIFFICULTIES, Difficulty, DIFFICULTY_STYLE, recordKey } from "../difficulty";
import { GAMES, GameMeta, gameVars } from "../meta";
import { GameId, GameSkill, GameStats } from "../types";
import { shortMeaning } from "../utils";
import { GameArt } from "./GameArt";

export interface GameSettings {
  topicId: string;
  count: number;
  preferWeak: boolean;
}

export const ALL_TOPICS = "all";
const COUNTS = [10, 20, 30];
const SKILLS: (GameSkill | "all")[] = ["all", "3d", "2d", "meaning", "spelling", "context", "speed"];

interface GameHubProps {
  topics: TopicItem[];
  settings: GameSettings;
  onSettingsChange: (s: GameSettings) => void;
  /** Từ có nghĩa thuộc chủ đề đang chọn. */
  candidates: VocabularyItem[];
  /** Số từ có nghĩa trong cả kho (để lấy đáp án nhiễu). */
  poolSize: number;
  weakWords: VocabularyItem[];
  stats: GameStats;
  onStart: (id: GameId, difficulty: Difficulty, words?: VocabularyItem[]) => void;
}

const Chip = ({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={cn(
      "min-h-9 px-3.5 rounded-full border text-[13px] cursor-pointer transition-colors motion-reduce:transition-none",
      on
        ? "border-primary bg-primary/15 font-semibold text-orange-800 dark:text-orange-300"
        : "bg-background font-medium text-foreground/80 hover:bg-muted",
    )}
  >
    {children}
  </button>
);

const StatCard = ({
  icon,
  tone,
  value,
  label,
}: {
  icon: ReactNode;
  tone: string;
  value: string;
  label: string;
}) => (
  <div className="flex items-center gap-3 min-w-40 rounded-2xl border bg-card px-4 py-3">
    <div className={cn("size-10 rounded-xl flex items-center justify-center text-white [&_svg]:size-5", tone)}>
      {icon}
    </div>
    <div>
      <div className="text-xl font-bold leading-tight">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  </div>
);

export const GameHub = ({
  topics,
  settings,
  onSettingsChange,
  candidates,
  poolSize,
  weakWords,
  stats,
  onStart,
}: GameHubProps) => {
  const { t } = useTranslation("games");
  const [skill, setSkill] = useState<GameSkill | "all">("all");
  const set = (patch: Partial<GameSettings>) => onSettingsChange({ ...settings, ...patch });

  const yesterday = moment().subtract(1, "day").format("YYYY-MM-DD");
  const streakAlive =
    stats.lastPlayed === stats.today.date || stats.lastPlayed === yesterday;
  const streak = streakAlive ? stats.streakDays : 0;

  const unlearned = candidates.filter((w) => !w.isLearned).length;

  const availability = (g: GameMeta) => {
    const usable = candidates.filter(g.eligible).length;
    const blocked = usable < g.minWords || poolSize < g.minPool;
    let note: string;
    if (poolSize < g.minPool) note = t("hub.needPool", { count: g.minPool });
    else if (usable < g.minWords) note = t(`game.${g.id}.needs`);
    else if (usable === candidates.length) note = t("hub.allUsable", { count: usable });
    else note = t("hub.someUsable", { usable, total: candidates.length });
    return { usable, blocked, note, partial: usable < candidates.length };
  };

  return (
    <div className="max-w-6xl mx-auto py-8 flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex-1 basis-96 min-w-0">
          <h1 className="text-3xl font-bold mb-2">{t("hub.title")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground max-w-xl">
            {t("hub.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <StatCard
            icon={<Flame />}
            tone="bg-linear-to-br from-amber-500 to-orange-600"
            value={t("hub.days", { count: streak })}
            label={t("hub.streak")}
          />
          <StatCard
            icon={<Check />}
            tone="bg-linear-to-br from-emerald-500 to-green-700"
            value={t("hub.words", { count: stats.today.words })}
            label={t("hub.today")}
          />
          <StatCard
            icon={<RotateCcw />}
            tone="bg-linear-to-br from-pink-500 to-rose-600"
            value={t("hub.words", { count: weakWords.length })}
            label={t("hub.toReview")}
          />
        </div>
      </section>

      <section
        aria-label={t("hub.sourceLabel")}
        className="rounded-xl border bg-card px-5 py-4 flex flex-wrap items-center gap-x-7 gap-y-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-muted-foreground mr-1">
            {t("hub.topic")}
          </span>
          <Chip on={settings.topicId === ALL_TOPICS} onClick={() => set({ topicId: ALL_TOPICS })}>
            {t("hub.allTopics")}
          </Chip>
          {topics.map((tp) => (
            <Chip key={tp.id} on={settings.topicId === tp.id} onClick={() => set({ topicId: tp.id })}>
              {tp.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-muted-foreground mr-1">
            {t("hub.count")}
          </span>
          {COUNTS.map((n) => (
            <Chip key={n} on={settings.count === n} onClick={() => set({ count: n })}>
              {t("hub.words", { count: n })}
            </Chip>
          ))}
        </div>
        <label className="flex items-center gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={settings.preferWeak}
            onChange={(e) => set({ preferWeak: e.target.checked })}
            className="size-4.5 accent-primary"
          />
          {t("hub.preferWeak")}
        </label>
        <div className="ml-auto text-[13px] text-muted-foreground">
          {t("hub.summary", { count: candidates.length, unlearned })}
        </div>
      </section>

      {candidates.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center flex flex-col items-center gap-3">
          <p className="text-base font-semibold">{t("hub.emptyTitle")}</p>
          <p className="text-sm text-muted-foreground max-w-md">{t("hub.emptyText")}</p>
          <Button asChild>
            <Link to={ROUTES.HOME}>{t("hub.goVocab")}</Link>
          </Button>
        </div>
      ) : (
        <section aria-label={t("hub.gamesLabel")} className="flex flex-col gap-4">
          <div role="group" aria-label={t("hub.skillLabel")} className="flex flex-wrap gap-2">
            {SKILLS.map((k) => (
              <Chip key={k} on={skill === k} onClick={() => setSkill(k)}>
                {t(`hub.skill.${k}`)}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {GAMES.filter((g) => skill === "all" || g.skill === skill).map((g) => {
              const Icon = g.icon;
              const a = availability(g);
              const dimension = g.skill === "3d" || g.skill === "2d" ? g.skill : null;
              // Hai trò lớn nhất chiếm nửa hàng mỗi trò, các trò còn lại 3 thẻ một hàng
              const big = skill === "all" && (g.id === "space" || g.id === "island");
              return (
                <article
                  key={g.id}
                  style={gameVars(g.id)}
                  className={cn(
                    "game-card flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm",
                    big ? "lg:col-span-3" : "lg:col-span-2",
                  )}
                >
                  <div className={cn("game-gradient relative flex justify-center overflow-hidden", big ? "h-48" : "h-32")}>
                    <GameArt id={g.id} className="h-full py-2" />
                    {dimension && (
                      <span className="absolute top-3 left-3 rounded-full bg-black/55 px-3 py-1 text-xs font-bold text-white">
                        {t(`hub.badge.${dimension}`)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex items-center gap-3">
                      <div className="game-solid size-10 shrink-0 rounded-xl flex items-center justify-center">
                        <Icon className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-[17px] font-bold">{t(`game.${g.id}.name`)}</h2>
                        <div className="text-xs text-muted-foreground">{t(`game.${g.id}.meta`)}</div>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground/80">{t(`game.${g.id}.desc`)}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(t(`game.${g.id}.tags`, { returnObjects: true }) as string[]).map((tag) => (
                        <span key={tag} className="game-tint rounded-full border px-2.5 py-0.5 text-xs">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-auto flex flex-col gap-2.5 pt-1">
                      <span
                        className={cn(
                          "text-xs",
                          a.blocked
                            ? "text-red-700 dark:text-red-400"
                            : a.partial
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-green-700 dark:text-green-400",
                        )}
                      >
                        {a.note}
                      </span>
                      <div role="group" aria-label={t("hub.playLabel", { name: t(`game.${g.id}.name`) })} className="grid grid-cols-3 gap-2">
                        {DIFFICULTIES.map((d) => {
                          const best = stats.best[recordKey(g.id, d)];
                          return (
                            <button
                              key={d}
                              type="button"
                              data-difficulty={d}
                              disabled={a.blocked}
                              onClick={() => onStart(g.id, d)}
                              className={cn(
                                "flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl px-1 py-1.5 text-white transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-40",
                                DIFFICULTY_STYLE[d],
                              )}
                            >
                              <span className="text-[15px] font-bold">{t(`difficulty.${d}`)}</span>
                              {!!best && (
                                <span className="flex items-center gap-1 text-xs font-medium tabular-nums">
                                  <Trophy className="size-3" aria-hidden="true" />
                                  <span className="sr-only">{t("hub.best")}</span>
                                  {best.toLocaleString()}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {weakWords.length > 0 && (
        <section
          aria-label={t("hub.weakLabel")}
          className="rounded-xl border border-orange-200 bg-orange-50 dark:border-orange-500/20 dark:bg-orange-500/10 p-5 flex flex-wrap items-center gap-4"
        >
          <div className="flex-1 basis-96 min-w-0">
            <h2 className="text-base font-bold mb-2">{t("hub.weakTitle")}</h2>
            <div className="flex flex-wrap gap-2">
              {weakWords.slice(0, 4).map((w) => (
                <span
                  key={w.id}
                  className="bg-background border border-orange-200 dark:border-orange-500/20 px-3 py-1.5 rounded-full text-sm"
                >
                  <strong>{w.text}</strong> · {shortMeaning(w.meaning)}
                </span>
              ))}
              {weakWords.length > 4 && (
                <span className="px-1 py-1.5 text-sm text-orange-800 dark:text-orange-300">
                  {t("hub.moreWords", { count: weakWords.length - 4 })}
                </span>
              )}
            </div>
          </div>
          <Button
            size="lg"
            disabled={poolSize < 4}
            onClick={() => onStart("quiz", "medium", weakWords.slice(0, 20))}
          >
            {t("hub.reviewNow", { count: Math.min(weakWords.length, 20) })}
          </Button>
        </section>
      )}
    </div>
  );
};
