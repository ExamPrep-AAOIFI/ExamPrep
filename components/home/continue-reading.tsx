"use client";

import { useEffect, useState } from "react";

import { LAST_LESSON_KEY } from "@/components/study/card-deck";

import { ContinueCard } from "./continue-card";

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
    <ContinueCard
      className="mt-8"
      eyebrow={last ? "Continue reading" : "Start reading"}
      title={lesson.title}
      detail={lesson.detail && !last ? lesson.detail : undefined}
      href={lesson.path}
      action={last ? "Continue" : "Start"}
    />
  );
}
