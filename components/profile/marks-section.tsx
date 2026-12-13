import { Bookmark, NotebookPen } from "lucide-react";

import { ListGroup, ListRow } from "@/components/ui/list-row";
import type { CardMark } from "@/lib/profile/data";

/** Bookmarked cards and notes, each linking back to its card. */
export function MarksSection({ bookmarks, notes }: { bookmarks: CardMark[]; notes: CardMark[] }) {
  return (
    <div className="grid gap-6">
      <MarkList
        title="Bookmarks"
        icon={<Bookmark />}
        items={bookmarks}
        empty="Tap Bookmark at the end of a lesson card to save it here."
      />
      <MarkList
        title="My notes"
        icon={<NotebookPen />}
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
      <h3 className="mb-2 px-1 font-sans text-sm font-medium text-muted-foreground">
        {title} <span className="tabular-nums">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="surface px-4 py-3 text-[0.9375rem] text-muted-foreground">{empty}</p>
      ) : (
        <ListGroup>
          {items.map((item) => (
            <ListRow
              key={item.href}
              href={item.href}
              icon={icon}
              tone="gold"
              title={item.cardTitle}
              details={item.where}
              body={
                item.body ? (
                  <span className="line-clamp-2 whitespace-pre-line">{item.body}</span>
                ) : undefined
              }
            />
          ))}
        </ListGroup>
      )}
    </div>
  );
}
