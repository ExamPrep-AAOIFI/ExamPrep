import { cn } from "@/lib/utils";

/** Title block for a study page: badges, serif title, optional extras. */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  meta,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("space-y-4", className)}>
      {eyebrow ? (
        <div className="flex flex-wrap items-center gap-2">{eyebrow}</div>
      ) : null}
      <h1 className="text-[2rem] leading-[1.15] font-semibold tracking-tight md:text-[2.5rem] lg:text-[2.75rem]">
        {title}
      </h1>
      {subtitle ? <div className="text-muted-foreground">{subtitle}</div> : null}
      {meta ? (
        <div className="text-[0.9375rem] text-muted-foreground">{meta}</div>
      ) : null}
    </header>
  );
}
