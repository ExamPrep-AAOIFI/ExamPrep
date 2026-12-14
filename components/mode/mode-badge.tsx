"use client";

import { t } from "@/lib/i18n";

import { useAppMode } from "./use-app-mode";

/** A small gold "CPSS" badge beside the wordmark while in CPSS mode. */
export function ModeBadge() {
  const mode = useAppMode();
  if (mode !== "cpss") return null;
  return (
    <span className="rounded-md border border-gold bg-gold-soft px-1.5 py-0.5 font-sans text-[0.6875rem] font-bold tracking-[0.12em] text-gold-strong">
      {t("nav.cpssBadge")}
    </span>
  );
}
