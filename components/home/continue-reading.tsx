"use client";

import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { LAST_LESSON_KEY } from "@/components/study/card-deck";
import { Button } from "@/components/ui/button";

type Lesson = { path: string; title: string; detail?: string };

/** Home (normal mode): the last lesson read on this device, else the first lesson. */
export function ContinueReading({ fallback }: { fallback: Lesson | null }) {
  const [last, setLast] = useState<Lesson | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_LESSON_KEY) ?? "null") as Lesson | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads storage once, after hydration
      if (saved?.path?.startsWith("/standards/")) setLast(saved);
    } catch {
      // Nothing saved.
    }
  }, []);
  const lesson = last ?? fallback;
  if (!lesson) return null;
  return (
    <section aria-labelledby="continue-reading" className="surface mt-8 p-4 md:p-5">
      <p id="continue-reading" className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">
        {last ? "Continue reading" : "Start reading"}
      </p>
      <h2 className="mt-1 text-xl font-semibold">{lesson.title}</h2>
      {lesson.detail && !last ? <p className="mt-0.5 text-sm text-muted-foreground">{lesson.detail}</p> : null}
      <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
        <Link href={lesson.path}>
          <BookOpen aria-hidden />
          {last ? "Continue" : "Start"}
        </Link>
      </Button>
    </section>
  );
}
