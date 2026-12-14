"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { GuideSlide } from "./guide-slides";

/**
 * Pages through the guide slides: swipe, arrow keys or the buttons. `onDone`
 * runs after the last slide (its button reads `doneLabel`).
 */
export function GuidePlayer({
  slides,
  doneLabel,
  onDone,
}: {
  slides: GuideSlide[];
  doneLabel: string;
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const slide = slides[index];
  const last = index === slides.length - 1;
  const go = (i: number) => setIndex(Math.max(0, Math.min(slides.length - 1, i)));

  return (
    <div
      className="flex flex-1 flex-col"
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse") start.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (start.current === null) return;
        const dx = e.clientX - start.current;
        start.current = null;
        if (Math.abs(dx) > 60) go(index + (dx < 0 ? 1 : -1));
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
    >
      <div key={slide.id} className="flex flex-1 animate-fade-in flex-col justify-center py-6" aria-live="polite">
        {slide.preview}
        <h2 className="mt-10 text-center text-[2rem] leading-[1.1] font-normal text-heading">{slide.title}</h2>
        <p className="mx-auto mt-3 max-w-sm text-center text-lg text-muted-foreground">{slide.line}</p>
      </div>

      <div className="flex justify-center gap-1.5" aria-label={`Screen ${index + 1} of ${slides.length}`} role="img">
        {slides.map((s, i) => (
          <span key={s.id} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-6 bg-gold" : "w-1.5 bg-border")} />
        ))}
      </div>

      <div className="mt-6 flex gap-3">
        <Button variant="outline" size="icon" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Back" className="size-14">
          <ArrowLeft aria-hidden />
        </Button>
        <Button size="lg" onClick={() => (last ? onDone() : go(index + 1))} className="flex-1">
          {last ? doneLabel : "Next"}
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}
