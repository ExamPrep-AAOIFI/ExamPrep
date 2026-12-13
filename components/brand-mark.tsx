import { cn } from "@/lib/utils";

/**
 * The StudyHub mark: an eight-pointed star (khātam) around an open book.
 * Drawn from public/brand/icon.svg with theme colours, so it adapts to
 * dark mode.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-48 -48 96 96"
      aria-hidden
      className={cn("size-8 shrink-0", className)}
    >
      <g
        fill="none"
        stroke="var(--primary)"
        strokeWidth="5"
        strokeLinejoin="round"
      >
        <rect x="-32" y="-32" width="64" height="64" />
        <rect x="-32" y="-32" width="64" height="64" transform="rotate(45)" />
      </g>
      <path
        d="M-19 -7 Q-9.5 -12 0 -7 Q9.5 -12 19 -7 L19 15 Q9.5 10 0 15 Q-9.5 10 -19 15 Z"
        fill="var(--gold)"
      />
      <line x1="0" y1="-7" x2="0" y2="15" stroke="var(--background)" strokeWidth="2" />
    </svg>
  );
}
