import { cn } from "@/lib/utils";

/**
 * A pill for a term name. Given onClick it becomes a button whose tap area
 * is 44px tall while the pill itself stays small.
 */
export function TermChip({
  children,
  onClick,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const pill = (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-[0.8125rem] font-medium text-foreground transition-colors",
        onClick && "group-hover:border-primary/40 group-hover:bg-secondary",
        className,
      )}
    >
      {children}
    </span>
  );
  if (!onClick) return pill;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex min-h-11 items-center rounded-full"
    >
      {pill}
    </button>
  );
}
