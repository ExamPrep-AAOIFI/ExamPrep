"use client";

import { WifiOff, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { flushOfflineMinutes } from "@/lib/offline/activity-queue";
import { clearOfflineData, registerServiceWorker } from "@/lib/offline/sw-client";

/*
 * In the root layout: registers the service worker (offline reading,
 * public/sw.js), shows a calm note once each time the device goes offline
 * (not on every page: offline, each page change is a fresh load of a saved
 * page, so the note remembers it was shown in sessionStorage until the
 * device is back online), sends study
 * minutes counted offline once it is back, and forgets saved pages on the
 * log-in and sign-up pages (only signed-out visitors see those).
 */
export function OfflineSupport() {
  const pathname = usePathname();
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    const register = () => void registerServiceWorker();
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    const update = () => {
      if (navigator.onLine) {
        forgetOfflineNote();
        setShowNote(false);
        void flushOfflineMinutes();
      } else if (!offlineNoteShown()) {
        rememberOfflineNote();
        setShowNote(true);
      }
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("load", register);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/signup") void clearOfflineData();
  }, [pathname]);

  // The note hides itself after a few seconds.
  useEffect(() => {
    if (!showNote) return;
    const timer = window.setTimeout(() => setShowNote(false), NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [showNote]);

  if (!showNote) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 [bottom:calc(max(var(--bottom-bar-height),env(safe-area-inset-bottom))+0.75rem)]">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-2 rounded-xl border border-border bg-card py-1 pl-4 pr-1 text-card-foreground shadow-soft"
      >
        <WifiOff aria-hidden className="size-4 shrink-0 text-warning" />
        <p className="min-w-0 flex-1 py-2 text-sm leading-snug">{t("offline.banner")}</p>
        <button
          type="button"
          onClick={() => setShowNote(false)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden className="size-4" />
          <span className="sr-only">{t("offline.dismiss")}</span>
        </button>
      </div>
    </div>
  );
}

const NOTE_MS = 6000;
/** Set while the device is offline and the note was shown (this tab). */
const NOTED_KEY = "studyhub:offline-noted";

function offlineNoteShown(): boolean {
  try {
    return sessionStorage.getItem(NOTED_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberOfflineNote() {
  try {
    sessionStorage.setItem(NOTED_KEY, "1");
  } catch {
    // Storage blocked: the note may show again on the next page.
  }
}

function forgetOfflineNote() {
  try {
    sessionStorage.removeItem(NOTED_KEY);
  } catch {
    // Nothing to forget.
  }
}
