import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/*
 * The one list pattern of the app: rows in a single card, each with a small
 * icon tile, a title, one grey line of details and a chevron. Used on Home,
 * Learn, the standard page and Profile.
 */

const TILE_TONES = {
  primary: "bg-primary text-primary-foreground",
  soft: "bg-secondary text-secondary-foreground",
  gold: "bg-gold-soft text-gold-strong",
  valid: "bg-valid-soft text-valid-strong",
  muted: "bg-muted text-muted-foreground",
} as const;

export type TileTone = keyof typeof TILE_TONES;

/** The small square at the start of a row (or a header card). */
export function IconTile({
  tone = "soft",
  size = "md",
  className,
  children,
}: {
  tone?: TileTone;
  size?: "md" | "lg";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center font-sans font-semibold tabular-nums",
        size === "md"
          ? "size-11 rounded-xl text-sm [&_svg]:size-5"
          : "size-14 rounded-2xl text-base [&_svg]:size-6",
        TILE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Rows grouped in one card, with dividers. */
export function ListGroup({
  className,
  children,
  label,
}: {
  className?: string;
  children: React.ReactNode;
  /** For screen readers when the list has no visible title. */
  label?: string;
}) {
  return (
    <ul aria-label={label} className={cn("surface divide-y divide-hairline overflow-hidden", className)}>
      {children}
    </ul>
  );
}

export function ListRow({
  href,
  icon,
  tone,
  title,
  details,
  trailing,
  body,
  external = false,
  chevron = true,
  onSelect,
  className,
}: {
  /** Without href the row is plain text (no chevron). */
  href?: string;
  icon?: React.ReactNode;
  tone?: TileTone;
  title: React.ReactNode;
  /** One line of grey details, e.g. "6 lessons · 162 questions". */
  details?: React.ReactNode;
  /** On the right, before the chevron (a status, a count). */
  trailing?: React.ReactNode;
  /** Extra text under the details (a note, a message). */
  body?: React.ReactNode;
  external?: boolean;
  chevron?: boolean;
  /** Client components only: the row is a button (e.g. opens a sheet). */
  onSelect?: () => void;
  className?: string;
}) {
  const content = (
    <>
      {icon ? <IconTile tone={tone}>{icon}</IconTile> : null}
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-medium text-heading">{title}</span>
        {details ? (
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">{details}</span>
        ) : null}
        {body ? <span className="mt-1.5 block text-[0.9375rem] leading-relaxed">{body}</span> : null}
      </span>
      {trailing ? <span className="shrink-0">{trailing}</span> : null}
      {(href || onSelect) && chevron ? (
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5"
        />
      ) : null}
    </>
  );
  const rowClass = cn("flex min-h-16 items-center gap-3.5 px-4 py-3", className);

  return (
    <li className="min-w-0">
      {href ? (
        external ? (
          <a href={href} className={cn(rowClass, "group transition-colors hover:bg-secondary/40")}>
            {content}
          </a>
        ) : (
          <Link href={href} className={cn(rowClass, "group transition-colors hover:bg-secondary/40")}>
            {content}
          </Link>
        )
      ) : onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          className={cn(rowClass, "group w-full text-left transition-colors hover:bg-secondary/40")}
        >
          {content}
        </button>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  );
}

/**
 * A line of explanation inside a ListGroup (first or last row): what the
 * rows are for, kept inside the card rather than floating above it.
 */
export function ListNote({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <li className={cn("bg-muted/40 px-4 py-3.5 text-sm leading-relaxed text-muted-foreground", className)}>
      {children}
    </li>
  );
}
