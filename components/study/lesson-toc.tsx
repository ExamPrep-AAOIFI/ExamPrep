"use client";

import { useMemo } from "react";

import type { TocItem } from "@/lib/content/types";

import { TocList } from "./toc-list";
import { useActiveHeading } from "./use-active-heading";

/** Sticky "On this page" sidebar for laptop screens. */
export function LessonToc({ items }: { items: TocItem[] }) {
  const ids = useMemo(() => items.map((i) => i.id), [items]);
  const active = useActiveHeading(ids);
  return (
    <nav aria-label="On this page">
      <p className="mb-3 px-3 text-sm font-semibold">On this page</p>
      <div className="border-l border-border">
        <TocList items={items} active={active} dense />
      </div>
    </nav>
  );
}
