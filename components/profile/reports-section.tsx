import { Flag, MessageSquareText } from "lucide-react";

import { ListGroup, ListRow } from "@/components/ui/list-row";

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
      <p className="surface flex items-start gap-2 px-4 py-3 text-[0.9375rem] text-muted-foreground">
        <Flag aria-hidden className="mt-0.5 size-4 shrink-0" />
        Spotted a mistake? Tap Report on a lesson card, key point, term or quiz
        result. Your reports and our answers show here.
      </p>
    );
  }
  return (
    <ListGroup>
      {reports.map((r) => (
        <ListRow
          key={r.id}
          href={r.href}
          icon={<Flag />}
          tone="soft"
          title={r.where}
          details={[r.detail, reportTypeLabel(r.type), dateFormat.format(new Date(r.createdAt))]
            .filter(Boolean)
            .join(" · ")}
          trailing={<ReportStatusBadge status={r.status} />}
          body={
            <>
              <span className="block whitespace-pre-line">{r.message}</span>
              {r.adminNote ? (
                <span className="mt-2 flex gap-2 border-l-2 border-note pl-3 text-[0.9375rem]">
                  <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-note-strong" />
                  <span>
                    <span className="font-semibold text-note-strong">From the StudyHub team: </span>
                    {r.adminNote}
                  </span>
                </span>
              ) : null}
            </>
          }
        />
      ))}
    </ListGroup>
  );
}
