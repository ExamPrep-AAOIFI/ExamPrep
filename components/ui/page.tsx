import { cn } from "@/lib/utils";

/*
 * Page layout on the shared spacing scale (see `surface` in
 * app/globals.css): the same width, padding and section gaps everywhere.
 */

const WIDTHS = {
  narrow: "max-w-2xl",
  default: "max-w-3xl",
  // The content editor: form and live preview side by side from `lg`.
  wide: "max-w-6xl",
} as const;

export function PageShell({
  width = "default",
  className,
  children,
}: {
  width?: keyof typeof WIDTHS;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main
      className={cn(
        "mx-auto w-full flex-1 animate-fade-in px-4 pt-6 pb-24 sm:px-6 md:pt-10",
        WIDTHS[width],
        className,
      )}
    >
      {children}
    </main>
  );
}

/** A page section: a small title above its content, mt-10 from the last. */
export function PageSection({
  id,
  title,
  action,
  className,
  children,
}: {
  id: string;
  title: React.ReactNode;
  /** A small link on the right of the title, e.g. "See all". */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={cn("mt-10", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 id={`${id}-title`} className="font-sans text-[0.9375rem] font-semibold text-heading">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * The big title of a main page (Learn, Practice, Challenge, Profile, the
 * settings pages): a small tracked eyebrow, a large light serif title, one
 * grey line, and optional actions on the right.
 */
export function PageTitle({
  eyebrow,
  title,
  description,
  actions,
  size = "lg",
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** "md" for sub-pages (Settings, Badges…). */
  size?: "lg" | "md";
  className?: string;
}) {
  return (
    <header className={cn("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1
          className={cn(
            "font-normal tracking-tight text-heading [overflow-wrap:anywhere]",
            eyebrow ? "mt-2" : null,
            size === "lg"
              ? "text-[2.5rem] leading-[1.05] md:text-[3rem]"
              : "text-[2rem] leading-[1.1] md:text-[2.375rem]",
          )}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-2.5 max-w-prose text-[0.9375rem] leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
