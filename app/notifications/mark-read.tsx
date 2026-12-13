"use client";

import { useEffect } from "react";

import { NOTIFICATIONS_EVENT } from "@/lib/notifications";

import { markNotificationsRead } from "./actions";

/** Once the list is on screen, mark it read and let the bell know. */
export function MarkRead() {
  useEffect(() => {
    let cancelled = false;
    void markNotificationsRead().then((ok) => {
      if (ok && !cancelled) window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
