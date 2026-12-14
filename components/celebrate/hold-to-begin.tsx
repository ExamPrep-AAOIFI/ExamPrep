"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const HOLD_MS = 2000;
const RING = 2 * Math.PI * 46;

/**
 * "Hold to begin my journey": press and hold for about two seconds while a
 * ring fills (a light vibration on phones that support it). Letting go early
 * eases the ring back, with no penalty. Space or Enter held down works the
 * same way.
 */
export function HoldToBegin({
  label,
  onComplete,
  disabled = false,
}: {
  label: string;
  onComplete: () => void;
  disabled?: boolean;
}) {
  const [progress, setProgress] = useState(0);
  // "hold" while pressed, "release" while easing back, "idle" otherwise.
  const [mode, setMode] = useState<"idle" | "hold" | "release">("idle");
  const value = useRef(0);
  const done = useRef(false);

  useEffect(() => {
    if (mode === "idle") return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      if (mode === "hold") {
        value.current = Math.min(1, value.current + dt / HOLD_MS);
        setProgress(value.current);
        if (value.current >= 1 && !done.current) {
          done.current = true;
          navigator.vibrate?.(30);
          setMode("idle");
          onComplete();
          return;
        }
      } else {
        value.current = Math.max(0, value.current - dt / 400);
        setProgress(value.current);
        if (value.current <= 0) {
          setMode("idle");
          return;
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [mode, onComplete]);

  const start = useCallback(() => {
    if (disabled || done.current) return;
    navigator.vibrate?.(10);
    setMode("hold");
  }, [disabled]);

  const stop = useCallback(() => {
    if (done.current) return;
    setMode((m) => (m === "hold" ? "release" : m));
  }, []);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        // Only the main button of a mouse or trackpad; any touch or pen.
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Some browsers refuse capture: the hold still works while over the button.
        }
        start();
      }}
      onLostPointerCapture={stop}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") stop();
      }}
      onBlur={stop}
      aria-label={`${label}. Press and hold.`}
      className={cn(
        "group relative mx-auto grid size-40 touch-none place-items-center rounded-full select-none outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
        disabled && "opacity-50",
      )}
    >
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r="46" fill="none" stroke="var(--border)" strokeWidth="4" />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="var(--gold)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - progress)}
        />
      </svg>
      <span
        className="grid size-32 place-items-center rounded-full bg-primary px-4 text-center text-[0.9375rem] leading-snug font-semibold text-primary-foreground transition-transform duration-200 group-active:scale-95"
      >
        {label}
      </span>
    </button>
  );
}
