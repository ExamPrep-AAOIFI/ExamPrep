"use client";

import { useEffect } from "react";

import { recordActivity } from "@/app/profile/actions";

const MINUTE_S = 60;

/**
 * Counts active time on lesson and quiz pages: only seconds while the tab
 * is visible. After each 60 such seconds it tells the server, which adds a
 * minute to today's total (at most one per real minute). Renders nothing.
 */
export function ActivityTracker() {
  useEffect(() => {
    let seconds = 0;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      seconds += 1;
      if (seconds >= MINUTE_S) {
        seconds = 0;
        void recordActivity(zone).catch(() => {});
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
