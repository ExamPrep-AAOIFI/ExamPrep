import { Bookmark, ChevronRight, NotebookPen } from "lucide-react";
import Link from "next/link";

import type { CardMark } from "@/lib/profile/data";

/** Bookmarked cards and notes, each linking back to its card. */
export function MarksSection({ bookmarks, notes }: { bookmarks: CardMark[]; notes: CardMark[] }) {
  return (
    <div className="grid gap-6">
      <MarkList
        title="Bookmarks"
        icon={<Bookmark aria-hidden className="size-4" />}
        items={bookmarks}
        empty="Tap Bookmark at the end of a lesson card to save it here."
      />
      <MarkList
        title="My notes"
        icon={<NotebookPen aria-hidden className="size-4" />}
        items={notes}
        empty="Open My note at the end of a lesson card to write one."
      />
    </div>
  );
}

function MarkList({
  title,
  icon,
  items,
  empty,
}: {
  title: string;
  icon: React.ReactNode;
  items: CardMark[];
  empty: string;
}) {
  return (
    <div>
      <h3 className="flex items-center gap-2 font-sans text-sm font-semibold tracking-[0.08em] text-gold-strong uppercase">
        {icon}
        {title}
        <span className="font-normal text-muted-foreground">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-heading">{item.cardTitle}</span>
                  <span className="block truncate text-sm text-muted-foreground">{item.where}</span>
                  {item.body ? (
                    <span className="mt-1 line-clamp-2 block text-[0.9375rem] whitespace-pre-line">
                      {item.body}
                    </span>
                  ) : null}
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
