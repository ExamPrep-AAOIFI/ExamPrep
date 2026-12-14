"use client";

import { useSyncExternalStore } from "react";

import { MODE_EVENT, readMode, type AppMode } from "@/lib/mode";

function subscribe(onChange: () => void) {
  window.addEventListener(MODE_EVENT, onChange);
  return () => window.removeEventListener(MODE_EVENT, onChange);
}

/** The app's mode (normal or CPSS), from the cookie; "normal" while rendering on the server. */
export function useAppMode(): AppMode {
  return useSyncExternalStore(subscribe, readMode, () => "normal");
}
