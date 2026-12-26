import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";

export const Stars = ({ value, className }: { value: number; className?: string }) => {
  const { t } = useTranslation("games");
  return (
    <span role="img" aria-label={t("level.stars", { count: value })} className="inline-flex gap-1">
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          className={cn(
            "size-5",
            className,
            n <= value ? "fill-amber-300 text-amber-300" : "fill-white/15 text-white/40",
          )}
        />
      ))}
    </span>
  );
};
