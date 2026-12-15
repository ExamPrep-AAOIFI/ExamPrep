import { CalendarDays, ChevronRight, CircleCheck, Flame, Megaphone, MessageSquareText, Swords, Trophy, UserPlus, Users } from "lucide-react";
import Link from "next/link";

import { safeNextPath } from "@/lib/safe-path";
import { cn } from "@/lib/utils";

export type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

const when = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** The notifications, newest first; unread ones stand out. */
export function NotificationList({ rows }: { rows: NotificationRow[] }) {
  return (
    <ul className="mt-6 grid gap-3">
      {rows.map((n) => {
        const unread = !n.read_at;
        const Icon =
          n.type === "report_fixed"
            ? CircleCheck
            : n.type.startsWith("report_")
              ? MessageSquareText
              : n.type === "duel_invite"
                ? Swords
                : n.type === "team_invite" || n.type === "team_challenge"
                  ? Users
                  : n.type === "challenge_result"
                    ? Trophy
                    : n.type === "daily_ready"
                      ? CalendarDays
                      : n.type === "streak_reminder"
                        ? Flame
                        : n.type === "friend_request" || n.type === "friend_accepted"
                          ? UserPlus
                          : Megaphone;
        const content = (
          <>
            <Icon
              aria-hidden
              className={cn(
                "mt-0.5 size-5 shrink-0",
                n.type === "report_fixed"
                  ? "text-valid"
                  : "text-muted-foreground",
              )}
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-start gap-2">
                <span
                  className={cn(
                    "min-w-0 flex-1 leading-snug text-heading",
                    unread && "font-semibold",
                  )}
                >
                  {n.title}
                </span>
                {unread ? (
                  <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                    New
                  </span>
                ) : null}
              </span>
              {n.body ? (
                <span className="mt-1.5 block text-[0.9375rem] leading-relaxed whitespace-pre-line text-foreground">
                  {n.body}
                </span>
              ) : null}
              <span className="mt-1.5 block text-sm text-muted-foreground">
                {when.format(new Date(n.created_at))}
              </span>
            </span>
          </>
        );
        const boxClass = cn(
          "flex gap-3 rounded-xl border p-4 shadow-soft",
          unread
            ? "border-primary/40 bg-secondary/60"
            : "border-border bg-card",
        );
        // Links are app paths only (set by our own database trigger).
        const href = n.link ? safeNextPath(n.link, "") || null : null;
        return (
          <li key={n.id}>
            {href ? (
              <Link
                href={href}
                className={cn(
                  boxClass,
                  "group transition-colors hover:border-primary/60",
                )}
              >
                {content}
                <ChevronRight
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 self-center text-muted-foreground"
                />
              </Link>
            ) : (
              <div className={boxClass}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
