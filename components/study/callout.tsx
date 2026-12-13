import {
  BookOpen,
  Briefcase,
  ChevronDown,
  CircleCheck,
  CircleX,
  Lightbulb,
  Link2,
  NotebookPen,
  Target,
  Telescope,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import type { CalloutType } from "@/lib/content/remark-lesson";
import { cn } from "@/lib/utils";

import { WithArabic } from "./arabic";

/** One entry per content block type. Colours come from app/globals.css. */
const CALLOUTS: Record<
  CalloutType,
  {
    label: string;
    icon: LucideIcon;
    box: string;
    accent: string;
    /** Icon colour, if different from the label. */
    iconTone?: string;
  }
> = {
  plain: {
    label: "Plain meaning",
    icon: Lightbulb,
    box: "border-info",
    accent: "text-info-strong",
  },
  example: {
    label: "Example",
    icon: NotebookPen,
    box: "border-note",
    accent: "text-note-strong",
  },
  valid: {
    label: "Valid",
    icon: CircleCheck,
    box: "border-valid",
    accent: "text-valid-strong",
  },
  invalid: {
    label: "Invalid",
    icon: CircleX,
    box: "border-invalid",
    accent: "text-invalid-strong",
  },
  basis: {
    label: "Shari'ah basis",
    icon: BookOpen,
    box: "border-gold",
    accent: "text-gold-strong",
  },
  mistake: {
    label: "Common mistake",
    icon: TriangleAlert,
    box: "border-warning",
    accent: "text-warning-strong",
  },
  link: {
    label: "Connected lesson",
    icon: Link2,
    box: "border-primary/60 text-[0.94em]",
    accent: "text-secondary-foreground",
  },
  exam: {
    label: "Exam focus",
    icon: Target,
    box: "border-gold",
    accent: "text-secondary-foreground",
    iconTone: "text-gold-strong",
  },
  case: {
    label: "Case study",
    icon: Briefcase,
    box: "border-note bg-note-soft",
    accent: "text-muted-foreground",
  },
  deeper: {
    label: "Go deeper",
    icon: Telescope,
    box: "border-primary/50",
    accent: "text-secondary-foreground",
  },
};

/*
 * Calm style: a thin coloured left border and a small label. Only Case study
 * (and checkpoints, see checkpoint.tsx) keep a soft tint.
 */
const BOX = "my-7 border-l-2";
const TINTED = new Set<CalloutType>(["case"]);
const PAD = "py-0.5 pl-4 md:pl-5";
const PAD_TINTED = "rounded-r-lg px-4 py-3.5 md:px-5 md:py-4";
const BODY =
  "mt-1.5 [&_li]:my-1 [&_ol]:my-2 [&_p]:my-0 [&_p+p]:mt-3 [&_ul]:my-2";

export function Callout({
  type,
  title,
  children,
  className,
}: {
  type: CalloutType;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { label, icon: Icon, box, accent, iconTone } = CALLOUTS[type];
  const heading = (
    <span
      className={cn(
        "flex items-center gap-1.5 text-[0.75rem] font-semibold tracking-[0.08em] uppercase",
        accent,
      )}
    >
      <Icon aria-hidden className={cn("size-3.5", iconTone)} strokeWidth={2.25} />
      {label}
    </span>
  );
  // "> [!exam] Exam focus" would repeat the label: drop a title that does.
  const showTitle = title && title.trim().toLowerCase() !== label.toLowerCase();
  const titleText = showTitle ? (
    <span className="mt-1.5 block font-serif text-[1.125em] leading-snug font-semibold text-heading">
      <WithArabic text={title} />
    </span>
  ) : null;

  // "Go deeper" is optional reading: closed until the student taps it.
  // A native <details> works without JavaScript and with the keyboard.
  if (type === "deeper") {
    return (
      <details className={cn(BOX, box, "group", className)}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-1 pl-4 md:pl-5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            {heading}
            {titleText}
          </span>
          <ChevronDown
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
          />
        </summary>
        {children ? (
          <div className={cn(BODY, "mt-0 pb-2 pl-4 md:pl-5")}>{children}</div>
        ) : null}
      </details>
    );
  }

  return (
    <aside
      aria-label={label}
      className={cn(BOX, TINTED.has(type) ? PAD_TINTED : PAD, box, className)}
    >
      <p>{heading}</p>
      {titleText ? <p>{titleText}</p> : null}
      {children ? <div className={BODY}>{children}</div> : null}
    </aside>
  );
}
