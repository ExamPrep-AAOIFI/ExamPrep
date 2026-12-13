import { ChevronRight, Flag, MessageSquareText } from "lucide-react";
import Link from "next/link";

import { reportTypeLabel, type ReportStatus } from "@/lib/reports";
import type { MyReport } from "@/lib/profile/data";
import { cn } from "@/lib/utils";

const STATUS: Record<ReportStatus, { label: string; className: string }> = {
  new: { label: "New", className: "border-info/50 bg-info-soft text-info-strong" },
  checking: { label: "Checking", className: "border-gold/60 bg-gold-soft text-gold-strong" },
  fixed: { label: "Fixed", className: "border-valid/50 bg-valid-soft text-valid-strong" },
  rejected: { label: "Kept as is", className: "border-border bg-muted text-muted-foreground" },
};

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        s.className,
      )}
    >
      {s.label}
    </span>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** My reports: what the student sent, its status and the team's note. */
export function ReportsSection({ reports }: { reports: MyReport[] }) {
  if (reports.length === 0) {
    return (
      <p className="flex items-start gap-2 text-[0.9375rem] text-muted-foreground">
        <Flag aria-hidden className="mt-0.5 size-4 shrink-0" />
        Spotted a mistake? Tap Report on a lesson card, key point, term or quiz
        result. Your reports and our answers show here.
      </p>
    );
  }
  return (
    <ul className="grid gap-3">
      {reports.map((r) => (
        <li key={r.id} className="min-w-0 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link
              href={r.href}
              className="group -my-1 inline-flex min-h-11 min-w-0 flex-1 items-center gap-1 font-medium text-heading hover:underline"
            >
              <span className="min-w-0">
                {r.where}
                {r.detail ? (
                  <span className="block truncate text-sm font-normal text-muted-foreground">
                    {r.detail}
                  </span>
                ) : null}
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
            <ReportStatusBadge status={r.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {reportTypeLabel(r.type)} · {dateFormat.format(new Date(r.createdAt))}
          </p>
          <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line">{r.message}</p>
          {r.adminNote ? (
            <div className="mt-3 flex gap-2 rounded-lg border border-note bg-note-soft px-3 py-2 text-[0.9375rem] leading-relaxed">
              <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-note" />
              <p>
                <span className="font-semibold text-note-strong">From the StudyHub team: </span>
                {r.adminNote}
              </p>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
