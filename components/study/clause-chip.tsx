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
        "inline-flex items-center rounded-md bg-muted px-1.5 font-sans align-[0.08em] text-[0.6875rem] leading-[1.125rem] font-medium whitespace-nowrap text-muted-foreground tabular-nums",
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
    <span className={cn("inline-flex flex-wrap gap-1", className)}>
      {clauses.map((c) => (
        <ClauseChip key={c} clause={c} />
      ))}
    </span>
  );
}
