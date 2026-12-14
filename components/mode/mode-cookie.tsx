"use client";

import { useEffect } from "react";

import { applyMode, MODE_CLASS, readMode, type AppMode } from "@/lib/mode";

/** Writes the mode cookie when it differs from the profile. */
export function ModeCookie({ mode }: { mode: AppMode }) {
  useEffect(() => {
    const classSet = document.documentElement.classList.contains(MODE_CLASS);
    if (readMode() !== mode || classSet !== (mode === "cpss")) applyMode(mode);
  }, [mode]);
  return null;
}
