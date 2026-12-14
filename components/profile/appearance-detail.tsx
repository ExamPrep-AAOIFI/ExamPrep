"use client";

import { useSyncExternalStore } from "react";

import { TEXT_SIZE_LABELS, readTextSize, subscribeTextSize } from "@/lib/text-size";
import { readTheme, subscribeTheme, type Theme } from "@/lib/theme";

const THEME_LABELS: Record<Theme, string> = {
  ivory: "Ivory",
  white: "White",
  dark: "Dark",
  night: "Night",
  system: "System",
};

/** "Ivory · Default text": the device's appearance settings (localStorage). */
export function AppearanceDetail() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  const size = useSyncExternalStore(subscribeTextSize, readTextSize, () => null);
  if (!theme || !size) return <>Theme and text size</>;
  const sizeLabel = size === "md" ? "Default text" : `${TEXT_SIZE_LABELS[size]} text`;
  return (
    <>
      {THEME_LABELS[theme]} · {sizeLabel}
    </>
  );
}
