"use client";

import { useEffect } from "react";

/*
 * A full-screen celebration for the big moments only (finishing setup,
 * passing a standard test, earning the certificate). Emerald blooms over the
 * screen, the StudyHub star draws itself in gold, then a calm line rises.
 * With reduced motion it is a plain fade (the global rule in globals.css).
 */
export function Celebration({
  title,
  line,
  onDone,
  durationMs = 2600,
}: {
  title: string;
  line?: string;
  onDone?: () => void;
  durationMs?: number;
}) {
  useEffect(() => {
    if (!onDone) return;
    const timer = window.setTimeout(onDone, durationMs);
    return () => window.clearTimeout(timer);
  }, [onDone, durationMs]);

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-0 z-[100] flex animate-bloom flex-col items-center justify-center bg-primary px-6 text-center text-primary-foreground"
    >
      <svg viewBox="-48 -48 96 96" aria-hidden className="size-28 md:size-36">
        <g fill="none" stroke="var(--gold)" strokeWidth="3.5" strokeLinejoin="round">
          <rect x="-32" y="-32" width="64" height="64" pathLength={1} strokeDasharray="1" className="animate-draw" />
          <rect
            x="-32"
            y="-32"
            width="64"
            height="64"
            transform="rotate(45)"
            pathLength={1}
            strokeDasharray="1"
            className="animate-draw"
          />
        </g>
        <path
          d="M-19 -7 Q-9.5 -12 0 -7 Q9.5 -12 19 -7 L19 15 Q9.5 10 0 15 Q-9.5 10 -19 15 Z"
          fill="var(--gold)"
          className="animate-rise"
        />
      </svg>
      <p className="mt-8 animate-rise font-serif text-[1.75rem] leading-tight font-semibold md:text-[2.25rem]">{title}</p>
      {line ? <p className="mt-2 max-w-sm animate-rise text-lg opacity-90">{line}</p> : null}
    </div>
  );
}
