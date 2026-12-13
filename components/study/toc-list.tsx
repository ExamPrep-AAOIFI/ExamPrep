"use client";

import type { TocItem } from "@/lib/content/types";
import { cn } from "@/lib/utils";

/** The list of section links, shared by the sidebar and the mobile menu. */
export function TocList({
  items,
  active,
  onNavigate,
  dense = false,
}: {
  items: TocItem[];
  active?: string;
  onNavigate?: () => void;
  dense?: boolean;
}) {
  return (
    <ol className="space-y-0.5">
      {items.map((item) => {
        const isActive = item.id === active;
        if (item.level === 1) {
          return (
            <li key={item.id} className="pt-4 first:pt-0">
              <a
                href={`#${item.id}`}
                onClick={onNavigate}
                className={cn(
                  "flex items-center rounded-md px-3 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase hover:text-foreground",
                  dense ? "min-h-8" : "min-h-11",
                  isActive && "text-primary",
                )}
              >
                {item.text}
              </a>
            </li>
          );
        }
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={onNavigate}
              aria-current={isActive ? "location" : undefined}
              className={cn(
                "-ml-px flex items-center border-l-2 py-1.5 pr-2 leading-snug transition-colors",
                dense ? "min-h-8 text-sm" : "min-h-11 text-[0.9375rem]",
                item.level === 3 ? "pl-7" : "pl-3",
                isActive
                  ? "border-primary font-medium text-primary"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              {item.text}
            </a>
          </li>
        );
      })}
    </ol>
  );
}
