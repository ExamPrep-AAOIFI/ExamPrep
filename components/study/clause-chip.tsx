import { cn } from "@/lib/utils";

/** A small chip for a clause reference, e.g. "2/1/1". */
export function ClauseChip({
  clause,
  className,
}: {
  clause: string;
  className?: string;
}) {
  const isNumber = /^\d/.test(clause);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-primary/15 bg-secondary px-2 py-px font-sans align-[0.08em] text-[0.75rem] leading-5 font-medium whitespace-nowrap text-secondary-foreground tabular-nums",
        className,
      )}
      aria-label={isNumber ? `Clause ${clause}` : undefined}
    >
      {isNumber ? clause : clause.charAt(0).toUpperCase() + clause.slice(1)}
    </span>
  );
}

/** A row of clause chips. */
export function ClauseChips({
  clauses,
  className,
}: {
  clauses: string[];
  className?: string;
}) {
  if (clauses.length === 0) return null;
  return (
    <span className={cn("inline-flex flex-wrap gap-1.5", className)}>
      {clauses.map((c) => (
        <ClauseChip key={c} clause={c} />
      ))}
    </span>
  );
}
