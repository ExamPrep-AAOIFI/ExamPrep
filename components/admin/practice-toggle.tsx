import Link from "next/link";

import { cn } from "@/lib/utils";

/** "Lesson quizzes only" / "Include practice" on the stats and quality pages. */
export function PracticeToggle({ on, href }: { on: boolean; href: (include: boolean) => string }) {
  return (
    <nav aria-label="Practice" className="mt-3">
      <ul className="flex flex-wrap gap-2">
        {[false, true].map((include) => (
          <li key={String(include)}>
            <Link
              href={href(include)}
              aria-current={include === on ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                include === on
                  ? "border-gold bg-gold-soft text-gold-strong"
                  : "border-border bg-card text-foreground hover:border-primary/40",
              )}
            >
              {include ? "Include practice" : "Lesson quizzes only"}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
