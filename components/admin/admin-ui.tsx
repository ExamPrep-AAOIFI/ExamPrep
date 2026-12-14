import Link from "next/link";

import { BackLink } from "@/components/study/back-link";
import { cn } from "@/lib/utils";

/*
 * Small building blocks for the admin pages, on the shared design: the
 * page header, status pills, count tiles and form fields.
 */

/** Back link, title, one grey line and an optional action on the right. */
export function AdminHeader({
  back,
  title,
  description,
  action,
}: {
  back?: { href: string; label: string };
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div>
      {back ? <BackLink href={back.href}>{back.label}</BackLink> : null}
      <div className={cn("flex flex-wrap items-end justify-between gap-3", back && "mt-3")}>
        <div className="min-w-0">
          <h1 className="text-[2rem] leading-[1.1] font-normal tracking-tight text-heading [overflow-wrap:anywhere] md:text-[2.375rem]">
            {title}
          </h1>
          {description ? <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{description}</p> : null}
        </div>
        {action}
      </div>
    </div>
  );
}

const PILL_TONES = {
  info: "border-info/50 bg-info-soft text-info-strong",
  gold: "border-gold/60 bg-gold-soft text-gold-strong",
  valid: "border-valid/50 bg-valid-soft text-valid-strong",
  invalid: "border-invalid/50 bg-invalid-soft text-invalid-strong",
  warning: "border-warning/60 bg-warning-soft text-warning-strong",
  muted: "border-border bg-muted text-muted-foreground",
} as const;

export type PillTone = keyof typeof PILL_TONES;

/** A small status label in one of the content-box colour families. */
export function Pill({
  tone = "muted",
  className,
  children,
}: {
  tone?: PillTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        PILL_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A count on the admin home: big number, label, link to the list. */
export function StatTile({
  href,
  value,
  label,
  hint,
  highlight = false,
}: {
  href?: string;
  value: React.ReactNode;
  label: string;
  hint?: string;
  highlight?: boolean;
}) {
  const body = (
    <>
      <span
        className={cn(
          "block font-serif text-[2rem] leading-none font-semibold tabular-nums",
          highlight ? "text-primary" : "text-heading",
        )}
      >
        {value}
      </span>
      <span className="mt-2 block text-sm font-medium text-heading">{label}</span>
      {hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span> : null}
    </>
  );
  const className = "surface block min-h-28 p-4 md:p-5";
  return href ? (
    <Link href={href} className={cn(className, "transition-colors hover:border-primary/40 hover:bg-secondary/30")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/** A labelled form field with an optional hint. */
export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-heading">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const textareaClass =
  "w-full resize-y rounded-lg border border-input bg-card px-3.5 py-2.5 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-invalid:border-invalid";

export const selectClass =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30";

/** A grey "nothing here" line in a card. */
export function EmptyState({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="surface flex items-start gap-2 px-4 py-3 text-[0.9375rem] text-muted-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
      {icon}
      <span>{children}</span>
    </p>
  );
}

/** A warning box (for "not set up yet" and load errors). */
export function AdminNotice({
  tone = "warning",
  children,
}: {
  tone?: "warning" | "info" | "error";
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === "info" ? "status" : "alert"}
      className={cn(
        "rounded-xl border px-4 py-3 leading-relaxed",
        tone === "warning" && "border-warning bg-warning-soft text-warning-strong",
        tone === "info" && "border-info bg-info-soft text-info-strong",
        tone === "error" && "border-invalid bg-invalid-soft text-invalid-strong",
      )}
    >
      {children}
    </p>
  );
}
