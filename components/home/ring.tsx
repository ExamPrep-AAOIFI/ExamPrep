import { cn } from "@/lib/utils";

const TONES = {
  primary: "text-primary",
  gold: "text-gold",
  heading: "text-heading",
} as const;

/**
 * A progress ring (decorative: the numbers are always written next to it).
 * `value` is 0…1. The arc grows in with `animate-ring` (off with reduced
 * motion).
 */
export function Ring({
  value,
  tone = "primary",
  size = 72,
  stroke = 7,
  className,
  children,
}: {
  value: number;
  tone?: keyof typeof TONES;
  size?: number;
  stroke?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}
    >
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className={cn("absolute inset-0 size-full -rotate-90", TONES[tone])}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        {v > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v)}
            className="animate-ring"
            style={{ ["--ring-length" as string]: `${c}` }}
          />
        ) : null}
      </svg>
      <span className="relative text-center leading-none">{children}</span>
    </span>
  );
}
