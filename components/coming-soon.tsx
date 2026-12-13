import type { LucideIcon } from "lucide-react";

/** A calm placeholder for a section that is not built yet. */
export function ComingSoon({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 animate-fade-in flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
        <Icon aria-hidden className="size-8" strokeWidth={1.75} />
      </span>
      <h1 className="mt-6 text-[2rem] leading-tight font-semibold tracking-tight">
        {title}
      </h1>
      <p className="mt-3 inline-flex items-center rounded-full border border-gold bg-gold-soft px-3 py-1 text-sm font-semibold text-gold-strong">
        Coming soon
      </p>
      <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
        {description}
      </p>
    </main>
  );
}
