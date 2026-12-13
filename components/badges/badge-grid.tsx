import { Lock } from "lucide-react";

import { BADGES, badgeById } from "@/lib/badges/settings";
import { cn } from "@/lib/utils";

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * Badges as a grid of tiles: icon, name, description and the date earned.
 * `all` also shows the ones not earned yet (greyed, with a lock): the
 * student's own page. Public profiles show only earned badges.
 */
export function BadgeGrid({ earned, all = false }: { earned: { id: string; earnedAt: string }[]; all?: boolean }) {
  const when = new Map(earned.map((b) => [b.id, b.earnedAt]));
  const list = all ? BADGES : earned.flatMap((b) => (badgeById(b.id) ? [badgeById(b.id)!] : []));
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {list.map((badge) => {
        const at = when.get(badge.id);
        const Icon = badge.icon;
        return (
          <li key={badge.id} className={cn("surface flex items-start gap-3 p-4", !at && "opacity-70")}>
            <span
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-full",
                at ? "bg-gold-soft text-gold-strong" : "bg-muted text-muted-foreground",
              )}
            >
              {at ? <Icon aria-hidden className="size-5" /> : <Lock aria-hidden className="size-4" />}
            </span>
            <span className="min-w-0">
              <span className="block font-medium text-heading">{badge.name}</span>
              <span className="block text-sm text-muted-foreground">{badge.description}</span>
              <span className={cn("mt-1 block text-sm", at ? "text-gold-strong" : "text-muted-foreground")}>
                {at ? `Earned ${dateLabel(at)}` : "Not earned yet"}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
