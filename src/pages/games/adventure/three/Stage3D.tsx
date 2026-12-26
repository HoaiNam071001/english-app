import { cn } from "@/lib/utils";
import { ComponentProps, RefObject } from "react";
import { useTranslation } from "react-i18next";

/** Khung chứa cảnh 3D; `children` là HUD phủ lên trên. */
export const Stage3D = ({
  host,
  failed,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { host: RefObject<HTMLDivElement | null>; failed: boolean }) => {
  const { t } = useTranslation("games");
  return (
    <div
      className={cn("absolute inset-0 touch-none select-none overflow-hidden bg-slate-950 text-white", className)}
      {...props}
    >
      <div ref={host} className="absolute inset-0" />
      {failed ? (
        <p className="absolute inset-0 m-auto h-fit max-w-md p-6 text-center text-base">{t("level.noWebgl")}</p>
      ) : (
        children
      )}
    </div>
  );
};
