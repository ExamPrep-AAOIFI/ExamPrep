import { EyeOff } from "lucide-react";

import { STATUS_LABELS } from "@/lib/admin/publishing";
import type { ContentStatus } from "@/lib/content/types";

import { Pill } from "./admin-ui";

/** The staff preview's label: what students would see, and whether they can. */
export function PreviewBanner({ status, visible }: { status: ContentStatus; visible: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-[0.9375rem]">
      <Pill tone={status === "published" ? "valid" : status === "draft" ? "muted" : "gold"}>{STATUS_LABELS[status]}</Pill>
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        {visible ? null : <EyeOff aria-hidden className="size-4" />}
        {visible ? "Students see this." : "Staff preview: students can't see this yet."}
      </span>
    </div>
  );
}
