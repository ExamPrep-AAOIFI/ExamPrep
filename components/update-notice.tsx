"use client";

import { Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { t } from "@/lib/i18n";
import { isHeld } from "@/lib/focus-routes";
import { isStaleBuildError, reloadForNewVersion, UPDATED_KEY, type UpdateReason } from "@/lib/offline/stale-build";

/*
 * Quiet updates. The build this tab was loaded from is inlined at build time
 * (next.config.ts); /api/version says which build the server runs now. They
 * are compared when the app regains focus and every 10 minutes. When a new
 * version is waiting, the app reloads into it at the next page change that
 * is not a quiz, exam or challenge (isHeld), so nobody loses an answer.
 * After the reload a short note says StudyHub was updated.
 *
 * A Server Function from the old build that the server no longer knows
 * (UnrecognizedActionError) also reloads, from any unhandled failure; the
 * players handle their own with recoverFromStaleBuild().
 */

const CURRENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID;
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** Focus and visibility events can fire in bursts: check at most this often. */
const MIN_GAP_MS = 60 * 1000;
const NOTE_MS = 4500;

export function UpdateNotice() {
  const pathname = usePathname();
  const [waiting, setWaiting] = useState<string | null>(null);
  const [note, setNote] = useState<UpdateReason | null>(null);
  const lastCheck = useRef(0);
  // The page shown when the new version was found: the reload waits for the next one.
  const currentPath = useRef(pathname);
  const foundOn = useRef<string | null>(null);
  useEffect(() => {
    currentPath.current = pathname;
  }, [pathname]);

  const check = useCallback(async () => {
    if (!CURRENT_BUILD || document.visibilityState !== "visible" || !navigator.onLine) return;
    const now = Date.now();
    if (now - lastCheck.current < MIN_GAP_MS) return;
    lastCheck.current = now;
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      if (!res.ok) return;
      const { buildId } = (await res.json()) as { buildId?: string | null };
      if (buildId && buildId !== CURRENT_BUILD) {
        foundOn.current ??= currentPath.current;
        setWaiting(buildId);
      }
    } catch {
      // Offline or a deploy in progress: try again next time.
    }
  }, []);

  // Regaining focus, and every 10 minutes (not on first load).
  useEffect(() => {
    lastCheck.current = Date.now();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  // A version is waiting: take it at the next safe page change.
  useEffect(() => {
    if (!waiting || pathname === foundOn.current || isHeld(pathname)) return;
    reloadForNewVersion("update");
  }, [waiting, pathname]);

  // An old Server Function the server no longer knows: reload into the new build.
  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      if (isStaleBuildError(event.reason)) {
        event.preventDefault();
        reloadForNewVersion(isHeld(window.location.pathname) ? "answer" : "update");
      }
    };
    window.addEventListener("unhandledrejection", onRejection);
    return () => window.removeEventListener("unhandledrejection", onRejection);
  }, []);

  // The short note after an update.
  useEffect(() => {
    let reason: string | null = null;
    try {
      reason = sessionStorage.getItem(UPDATED_KEY);
      sessionStorage.removeItem(UPDATED_KEY);
    } catch {
      // Storage blocked: no note.
    }
    if (reason !== "update" && reason !== "answer") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads storage once, after hydration
    setNote(reason);
    const timer = window.setTimeout(() => setNote(null), reason === "answer" ? NOTE_MS * 2 : NOTE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!note) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 [bottom:calc(max(var(--bottom-bar-height),env(safe-area-inset-bottom))+0.75rem)]"
    >
      <div className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-card-foreground shadow-soft">
        <Sparkles aria-hidden className="size-4 shrink-0 text-gold" />
        <p className="min-w-0 flex-1 text-sm leading-snug">
          {note === "answer" ? t("updateNotice.retryAnswer") : t("updateNotice.updated")}
        </p>
      </div>
    </div>
  );
}
