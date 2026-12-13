"use client";

import { RefreshCw, Sparkles, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { holdsUpdates } from "@/lib/focus-routes";

/*
 * "A new version of StudyHub is available." The build this tab was loaded
 * from is inlined at build time (next.config.ts); /api/version says which
 * build the server runs now. They are compared when the app regains focus
 * and every 10 minutes, never on first load.
 */

const CURRENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID;
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** Focus and visibility events can fire in bursts: check at most this often. */
const MIN_GAP_MS = 60 * 1000;
/** While a notice is waiting for a quiz or checkpoint to end. */
const HOLD_RECHECK_MS = 3000;
const SEEN_KEY = "studyhub:update-seen";

function alreadySeen(buildId: string): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === buildId;
  } catch {
    return false;
  }
}

function markSeen(buildId: string) {
  try {
    localStorage.setItem(SEEN_KEY, buildId);
  } catch {
    // Private mode: it may show again after a reload, which is harmless.
  }
}

/** A quiz or an open checkpoint is on screen: don't interrupt. */
function isHeld(pathname: string): boolean {
  return holdsUpdates(pathname) || document.querySelector("[data-hold-updates]") !== null;
}

export function UpdateNotice() {
  const pathname = usePathname();
  const [pending, setPending] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const lastCheck = useRef(0);

  const check = useCallback(async () => {
    if (!CURRENT_BUILD || document.visibilityState !== "visible") return;
    const now = Date.now();
    if (now - lastCheck.current < MIN_GAP_MS) return;
    lastCheck.current = now;
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      if (!res.ok) return;
      const { buildId } = (await res.json()) as { buildId?: string | null };
      if (buildId && buildId !== CURRENT_BUILD && !alreadySeen(buildId)) {
        setPending(buildId);
      }
    } catch {
      // Offline or a deploy in progress: try again next time.
    }
  }, []);

  // Regaining focus, and every 10 minutes. The first check waits for one of
  // these, so nothing appears on first load.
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

  // Show a waiting version once nothing needs the student's focus, and
  // step aside if a quiz or checkpoint starts while it is up. Checked now,
  // after each navigation, and every few seconds while a version waits.
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const update = () => {
      const isNowHeld = isHeld(pathname);
      setHeld(isNowHeld);
      if (!isNowHeld && !shown) {
        markSeen(pending); // at most once per new version
        setShown(true);
      }
    };
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, HOLD_RECHECK_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [pending, shown, pathname]);

  if (!shown || held) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 [bottom:calc(max(var(--bottom-bar-height),env(safe-area-inset-bottom))+0.75rem)]"
    >
      <div className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-2 rounded-xl border border-border bg-card py-1.5 pr-1.5 pl-4 text-card-foreground shadow-soft">
        <Sparkles aria-hidden className="size-4 shrink-0 text-gold" />
        <p className="min-w-0 flex-1 py-2 text-sm leading-snug">
          A new version of StudyHub is available.
        </p>
        <Button size="sm" onClick={() => window.location.reload()}>
          <RefreshCw aria-hidden />
          Refresh
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Dismiss"
          title="Dismiss"
          onClick={() => {
            setShown(false);
            setPending(null);
          }}
          className="text-muted-foreground"
        >
          <X aria-hidden />
        </Button>
      </div>
    </div>
  );
}
