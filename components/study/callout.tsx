import {
  BookOpen,
  CircleCheck,
  CircleX,
  Lightbulb,
  Link2,
  NotebookPen,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import type { CalloutType } from "@/lib/content/remark-lesson";
import { cn } from "@/lib/utils";

import { WithArabic } from "./arabic";

/** One entry per content block type. Colours come from app/globals.css. */
const CALLOUTS: Record<
  CalloutType,
  { label: string; icon: LucideIcon; box: string; accent: string }
> = {
  plain: {
    label: "Plain meaning",
    icon: Lightbulb,
    box: "border-info bg-info-soft",
    accent: "text-info-strong",
  },
  example: {
    label: "Example",
    icon: NotebookPen,
    box: "border-note bg-note-soft",
    accent: "text-note-strong",
  },
  valid: {
    label: "Valid",
    icon: CircleCheck,
    box: "border-valid bg-valid-soft",
    accent: "text-valid-strong",
  },
  invalid: {
    label: "Invalid",
    icon: CircleX,
    box: "border-invalid bg-invalid-soft",
    accent: "text-invalid-strong",
  },
  basis: {
    label: "Shari'ah basis",
    icon: BookOpen,
    box: "border-gold bg-gold-soft",
    accent: "text-gold-strong",
  },
  mistake: {
    label: "Common mistake",
    icon: TriangleAlert,
    box: "border-warning bg-warning-soft",
    accent: "text-warning-strong",
  },
  link: {
    label: "Connected lesson",
    icon: Link2,
    box: "border-primary/60 bg-secondary/50 text-[0.94em]",
    accent: "text-secondary-foreground",
  },
};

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
  const { label, icon: Icon, box, accent } = CALLOUTS[type];
  return (
    <aside
      aria-label={label}
      className={cn(
        "my-6 rounded-r-lg border-l-[3px] px-4 py-3.5 md:px-5 md:py-4",
        box,
        className,
      )}
    >
      <p
        className={cn(
          "flex items-center gap-2 text-[0.8125rem] font-semibold tracking-wide uppercase",
          accent,
        )}
      >
        <Icon aria-hidden className="size-4" strokeWidth={2.25} />
        {label}
      </p>
      {title ? (
        <p className="mt-1.5 font-serif text-[1.125em] leading-snug font-semibold text-foreground">
          <WithArabic text={title} />
        </p>
      ) : null}
      {children ? (
        <div className="mt-1.5 [&_li]:my-1 [&_ol]:my-2 [&_p]:my-0 [&_p+p]:mt-3 [&_ul]:my-2">
          {children}
        </div>
      ) : null}
    </aside>
  );
}
