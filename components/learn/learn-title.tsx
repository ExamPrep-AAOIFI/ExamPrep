"use client";

import { useAppMode } from "@/components/mode/use-app-mode";

/** "Pathway" in CPSS mode (as in the bottom bar), "Learn" otherwise. */
export function LearnTitle({ cpss, normal }: { cpss: string; normal: string }) {
  return <>{useAppMode() === "cpss" ? cpss : normal}</>;
}
