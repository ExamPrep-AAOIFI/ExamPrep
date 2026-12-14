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
    <header className={cn("space-y-2", className)}>
      {eyebrow ? (
        <div className="flex flex-wrap items-center gap-2">{eyebrow}</div>
      ) : null}
      <h1 className="text-[2.25rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.75rem]">
        {title}
      </h1>
      {subtitle ? <div className="text-muted-foreground">{subtitle}</div> : null}
      {meta ? (
        <div className="text-[0.9375rem] text-muted-foreground">{meta}</div>
      ) : null}
    </header>
  );
}
