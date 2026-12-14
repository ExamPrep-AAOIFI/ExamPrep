"use client";

import Link from "next/link";
import { RadioGroup } from "radix-ui";
import { useActionState, useState } from "react";

import { startPractice, type PracticeFormState } from "@/app/practice/actions";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import {
  PRACTICE_DIFFICULTIES,
  PRACTICE_DIFFICULTY_LABELS,
  PRACTICE_SIZES,
  type PracticeDifficulty,
} from "@/lib/practice/settings";
import type { SetupStandard } from "@/lib/practice/data";
import { cn } from "@/lib/utils";

const segment =
  "min-h-12 rounded-full px-2 text-[0.9375rem] font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=checked]:bg-surface-raised data-[state=checked]:text-primary data-[state=checked]:shadow-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary";

/** Practice quiz setup: standard, passed lessons, difficulty, length. */
export function PracticeSetup({
  standards,
  initial,
}: {
  standards: SetupStandard[];
  initial?: { standard?: string; lessons?: number[]; section?: { id: string; title: string; href: string } };
}) {
  const section = initial?.section;
  const [state, action] = useActionState<PracticeFormState, FormData>(startPractice, {});
  const first = standards.find((s) => s.slug === initial?.standard) ?? standards[0];
  const [slug, setSlug] = useState(first.slug);
  const standard = standards.find((s) => s.slug === slug) ?? first;
  const [picked, setPicked] = useState<Set<number>>(() => {
    const wanted = (initial?.lessons ?? []).filter((n) => first.lessons.some((l) => l.position === n));
    return new Set(wanted.length ? wanted : first.lessons.map((l) => l.position));
  });
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>("mixed");
  const [size, setSize] = useState<number>(PRACTICE_SIZES[0]);

  function chooseStandard(next: string) {
    setSlug(next);
    const s = standards.find((x) => x.slug === next);
    setPicked(new Set(s?.lessons.map((l) => l.position) ?? []));
  }

  function toggle(n: number) {
    const next = new Set(picked);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    setPicked(next);
  }

  return (
    <form action={action} className="grid gap-8">
      {section ? (
        <div className="rounded-xl border border-info bg-info-soft px-4 py-3 text-info-strong">
          <input type="hidden" name="section" value={section.id} />
          <p className="font-semibold">Only questions on: {section.title}</p>
          <Link href={section.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-2">
            Use the whole lessons instead
          </Link>
        </div>
      ) : null}
      <fieldset>
        <legend className="text-sm font-semibold text-heading">Standard</legend>
        <RadioGroup.Root name="standard" value={slug} onValueChange={chooseStandard} className="surface mt-2.5 divide-y divide-border/70 overflow-hidden">
          {standards.map((s) => (
            <RadioGroup.Item
              key={s.slug}
              value={s.slug}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left data-[state=checked]:bg-secondary/50"
            >
              <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border", s.slug === slug ? "border-primary" : "border-input")}>
                {s.slug === slug ? <span className="size-2.5 rounded-full bg-primary" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-heading">{s.label} · {s.title}</span>
                <span className="block text-sm text-muted-foreground">
                  {s.lessons.length} lesson{s.lessons.length === 1 ? "" : "s"} passed
                </span>
              </span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </fieldset>

      <fieldset>
        <div className="flex items-baseline justify-between gap-3">
          <legend className="text-sm font-semibold text-heading">Lessons</legend>
          <span className="text-sm text-muted-foreground">Only lessons you have passed</span>
        </div>
        <ul className="surface mt-2.5 divide-y divide-border/70 overflow-hidden">
          {standard.lessons.map((l) => (
            <li key={l.position}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
                <input
                  type="checkbox"
                  name="lessons"
                  value={l.position}
                  checked={picked.has(l.position)}
                  onChange={() => toggle(l.position)}
                  className="size-5 shrink-0 accent-primary"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-muted-foreground">Lesson {l.position}</span>
                  <span className="block font-medium text-heading">{l.title}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend id="difficulty-label" className="text-sm font-semibold text-heading">Difficulty</legend>
        <RadioGroup.Root
          name="difficulty"
          aria-labelledby="difficulty-label"
          value={difficulty}
          onValueChange={(v) => setDifficulty(v as PracticeDifficulty)}
          orientation="horizontal"
          className="mt-2.5 grid grid-cols-2 gap-1 rounded-[1.75rem] border border-hairline bg-muted p-1 sm:grid-cols-4 sm:rounded-full"
        >
          {PRACTICE_DIFFICULTIES.map((d) => (
            <RadioGroup.Item key={d} value={d} className={segment}>
              {PRACTICE_DIFFICULTY_LABELS[d]}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </fieldset>

      <fieldset>
        <legend id="size-label" className="text-sm font-semibold text-heading">Questions</legend>
        <RadioGroup.Root
          name="size"
          aria-labelledby="size-label"
          value={String(size)}
          onValueChange={(v) => setSize(Number(v))}
          orientation="horizontal"
          className="mt-2.5 grid grid-cols-3 gap-1 rounded-full border border-hairline bg-muted p-1"
        >
          {PRACTICE_SIZES.map((n) => (
            <RadioGroup.Item key={n} value={String(n)} className={segment}>
              {n}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </fieldset>

      {state.error ? (
        <p role="alert" className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {state.error}
        </p>
      ) : null}

      <div>
        <StartQuizButton className="w-full sm:w-auto">Start practice quiz</StartQuizButton>
        <p className="mt-3 text-sm text-muted-foreground">Practice never changes your lesson progress.</p>
      </div>
    </form>
  );
}
