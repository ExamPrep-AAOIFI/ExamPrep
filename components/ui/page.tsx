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
