"use client";

import { useEffect } from "react";

import { recordActivity } from "@/app/profile/actions";
import { flushOfflineMinutes, queueOfflineMinute } from "@/lib/offline/activity-queue";

const MINUTE_S = 60;

/**
 * Counts active time on lesson and quiz pages: only seconds while the tab
 * is visible. After each 60 such seconds it tells the server, which adds a
 * minute to today's total (at most one per real minute). Offline (a lesson
 * saved on the device), the minute waits on the device and is sent once the
 * app is back online (lib/offline/activity-queue.ts). Renders nothing.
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
        if (!navigator.onLine) queueOfflineMinute();
        else
          void recordActivity(zone)
            .then(() => flushOfflineMinutes())
            .catch(() => queueOfflineMinute());
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
