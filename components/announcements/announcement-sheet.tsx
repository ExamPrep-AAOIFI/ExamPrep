"use client";

import { ArrowRight, ExternalLink, Megaphone } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import {
  getNextAnnouncement,
  markAnnouncementRead,
  type Announcement,
} from "@/app/announcements/actions";
import { Button } from "@/components/ui/button";
import { isHeld } from "@/lib/focus-routes";
import { safeNextPath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** Let the page settle before showing anything. */
const FIRST_DELAY_MS = 1500;
/** While an announcement waits for a quiz or checkpoint to end. */
const HOLD_RECHECK_MS = 3000;

/**
 * Admin announcements, shown once each as a calm sheet at the bottom of
 * the screen: never during a quiz or an open checkpoint (the same rule as
 * the update notice). Seen as soon as it is shown.
 */
export function AnnouncementSheet() {
  const pathname = usePathname();
  const [next, setNext] = useState<Announcement | null>(null);
  const [shown, setShown] = useState<Announcement | null>(null);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    if (!getSupabaseEnv()) return;
    try {
      // Skip the request for visitors who aren't signed in (UI only; the
      // Server Function checks the user itself).
      const { data } = await createClient().auth.getSession();
      if (!data.session) return;
      setNext(await getNextAnnouncement());
    } catch {
      // Offline or not set up: try again on the next visit.
    }
  }, []);

  // Once per page load (the layout stays mounted across navigations).
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const timer = window.setTimeout(() => void load(), FIRST_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Show the waiting announcement once nothing needs the student's focus.
  useEffect(() => {
    if (!next || shown) return;
    const update = () => {
      if (isHeld(pathname)) return;
      setShown(next);
      void markAnnouncementRead(next.id);
    };
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, HOLD_RECHECK_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [next, shown, pathname]);

  // If a quiz starts while it is up, step aside (it has been seen).
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!shown) return;
    const check = () => setHeld(isHeld(pathname));
    const first = window.setTimeout(check, 0);
    const timer = window.setInterval(check, HOLD_RECHECK_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [shown, pathname]);

  if (!shown || held) return null;

  const dismiss = () => {
    setShown(null);
    setNext(null);
    // There may be another one waiting.
    void load();
  };
  return <AnnouncementCard announcement={shown} onDismiss={dismiss} />;
}

/** The sheet itself: title, message, an optional link and "Got it". */
export function AnnouncementCard({
  announcement,
  onDismiss,
  preview = false,
}: {
  announcement: Announcement;
  onDismiss: () => void;
  /** Admin preview: drawn in place (not fixed to the screen), buttons inert. */
  preview?: boolean;
}) {
  const titleId = useId();
  const external = announcement.link?.startsWith("https://") ?? false;
  // In-app links go through safeNextPath: a path like "/\evil.com" would leave the site.
  const link = external ? announcement.link : announcement.link ? safeNextPath(announcement.link, "") || null : null;

  return (
    <section
      role={preview ? "figure" : "dialog"}
      aria-modal={preview ? undefined : "false"}
      aria-labelledby={titleId}
      className={
        preview
          ? "flex justify-center"
          : "pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 [bottom:calc(max(var(--bottom-bar-height),env(safe-area-inset-bottom))+0.75rem)]"
      }
    >
      <div
        inert={preview || undefined}
        className="pointer-events-auto w-full max-w-md animate-fade-in rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-soft"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-soft text-gold-strong"
          >
            <Megaphone className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg leading-snug font-semibold">
              {announcement.title}
            </h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed whitespace-pre-line text-foreground">
              {announcement.message}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {link ? (
            <Button asChild variant="outline">
              {external ? (
                <a href={link} target="_blank" rel="noopener noreferrer" onClick={onDismiss}>
                  Learn more
                  <ExternalLink aria-hidden />
                </a>
              ) : (
                <Link href={link} onClick={onDismiss}>
                  Learn more
                  <ArrowRight aria-hidden />
                </Link>
              )}
            </Button>
          ) : null}
          <Button onClick={onDismiss}>Got it</Button>
        </div>
      </div>
    </section>
  );
}
