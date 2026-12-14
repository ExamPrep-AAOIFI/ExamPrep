/*
 * Study minutes counted while offline wait here (localStorage) until the
 * app is back online, then go to recordOfflineMinutes. Browser only.
 */

import { recordOfflineMinutes } from "@/app/profile/actions";

const KEY = "studyhub:offline-minutes";

type Queue = Record<string, number>; // day (YYYY-MM-DD, this device's time zone) → minutes

function read(): Queue {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    return value && typeof value === "object" ? (value as Queue) : {};
  } catch {
    return {};
  }
}

function write(queue: Queue) {
  try {
    if (Object.keys(queue).length) localStorage.setItem(KEY, JSON.stringify(queue));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the minute is lost, which is harmless.
  }
}

function localDay(): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Counts one minute studied without a connection. */
export function queueOfflineMinute() {
  const queue = read();
  const day = localDay();
  queue[day] = (queue[day] ?? 0) + 1;
  write(queue);
}

let flushing = false;

/** Sends waiting minutes; keeps them if the app is still offline. */
export async function flushOfflineMinutes() {
  if (flushing || !navigator.onLine) return;
  const queue = read();
  const entries = Object.entries(queue).map(([day, minutes]) => ({ day, minutes }));
  if (!entries.length) return;
  flushing = true;
  try {
    await recordOfflineMinutes(entries);
    write({});
  } catch {
    // Still offline, or a new version is loading: try again later.
  } finally {
    flushing = false;
  }
}
