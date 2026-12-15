"use client";

import { WifiOff, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { flushOfflineMinutes } from "@/lib/offline/activity-queue";
import { clearOfflineData, isPageSaved, registerServiceWorker } from "@/lib/offline/sw-client";

/*
 * In the root layout: registers the service worker (offline reading,
 * public/sw.js), shows a calm note once each time the device goes offline
 * (not on every page: offline, each page change is a fresh load of a saved
 * page, so the note remembers it was shown in sessionStorage until the
 * device is back online), sends study
 * minutes counted offline once it is back, and forgets saved pages on the
 * log-in and sign-up pages (only signed-out visitors see those).
 *
 * Offline, the app stays as it is: a tap on a link to a page saved on the
 * device opens it (a plain page load, which the worker answers from the
 * saved copy), and a tap on anything that needs the internet (an unsaved
 * page, a form) shows a small note and stays on the page, instead of
 * leaving the app for the "You're offline" page.
 */
export function OfflineSupport() {
  const pathname = usePathname();
  const [note, setNote] = useState<"offline" | "needs" | null>(null);

  useEffect(() => {
    const register = () => void registerServiceWorker();
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    const update = () => {
      if (navigator.onLine) {
        forgetOfflineNote();
        setNote(null);
        void flushOfflineMinutes();
      } else if (!offlineNoteShown()) {
        rememberOfflineNote();
        setNote("offline");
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

  // Offline: keep the student in the app (see the comment above).
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (navigator.onLine || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const here = window.location;
      if (url.pathname === here.pathname && url.search === here.search) return; // same page (a #part)
      event.preventDefault();
      event.stopPropagation();
      void isPageSaved(url.pathname).then((saved) => {
        if (saved && url.search === "") window.location.assign(url.pathname + url.hash);
        else setNote("needs");
      });
    };
    const onSubmit = (event: SubmitEvent) => {
      if (navigator.onLine) return;
      event.preventDefault();
      event.stopPropagation();
      setNote("needs");
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/signup") void clearOfflineData();
  }, [pathname]);

  // The note hides itself after a few seconds.
  useEffect(() => {
    if (note === null) return;
    const timer = window.setTimeout(() => setNote(null), NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [note]);

  if (note === null) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 [bottom:calc(max(var(--bottom-bar-height),env(safe-area-inset-bottom))+0.75rem)]">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-2 rounded-xl border border-border bg-card py-1 pl-4 pr-1 text-card-foreground shadow-soft"
      >
        <WifiOff aria-hidden className="size-4 shrink-0 text-warning" />
        <p className="min-w-0 flex-1 py-2 text-sm leading-snug">{t(note === "needs" ? "offline.needsInternet" : "offline.banner")}</p>
        <button
          type="button"
          onClick={() => setNote(null)}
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
