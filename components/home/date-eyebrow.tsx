"use client";

import { useSyncExternalStore } from "react";

import { readAccentSettings, subscribeAccent } from "@/lib/accent";
import { hijriDate } from "@/lib/hijri";

/** Re-render at most once a minute; the date changes only at midnight. */
function readNow(): number {
  return Math.floor(Date.now() / 60_000);
}
function subscribeMinute(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * Home's eyebrow: "FRIDAY · 5 RAJAB 1448", on this device's clock (like the
 * daily accent), with the student's Hijri adjustment. Empty on the server;
 * without a Hijri calendar only the weekday shows.
 */
export function DateEyebrow() {
  const minute = useSyncExternalStore(subscribeMinute, readNow, () => null);
  const { offset } = useSyncExternalStore(subscribeAccent, readAccentSettings, () => SERVER);
  if (minute === null) return <span aria-hidden>&nbsp;</span>;
  const now = new Date(minute * 60_000);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(now);
  const h = hijriDate(now, offset);
  return (
    <span>
      {weekday}
      {h ? (
        <>
          <span aria-hidden> · </span>
          <span className="sr-only">, </span>
          {h.day} {h.monthName} {h.year}
          <span className="sr-only"> AH</span>
        </>
      ) : null}
    </span>
  );
}

const SERVER = { choice: "brand", special: false, offset: 0 } as const;
