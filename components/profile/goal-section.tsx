"use client";

import { BookOpenText, CalendarDays, Check, GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveGoalAndDate } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Goal } from "@/lib/auth/profile-types";
import { cn } from "@/lib/utils";

import { ExamCountdown } from "./exam-countdown";

export type WindowOption = { id: string; label: string; examDate: string; registrationDeadline: string | null; note: string | null };

const OPTIONS: { value: Goal; label: string; description: string; icon: typeof BookOpenText }[] = [
  {
    value: "learn",
    label: "Learn Islamic finance",
    description: "Read every standard freely, at your own pace. No quizzes.",
    icon: BookOpenText,
  },
  {
    value: "cpss",
    label: "CPSS exam pathway",
    description: "Themed modules, quizzes, a learning path and a study plan to your exam date.",
    icon: GraduationCap,
  },
];

const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * My goal and exam date. Nothing saves until "Save": choose the goal, then
 * (for CPSS) one of the real exam sittings, another date, or "Not sure yet".
 */
export function GoalSection({
  goal,
  examDate,
  today,
  windows,
}: {
  goal: Goal;
  examDate: string | null;
  today: string;
  windows: WindowOption[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<{ goal: Goal; date: string | null }>({ goal, date: examDate });
  const [choice, setChoice] = useState<Goal>(goal);
  const matching = windows.find((w) => w.examDate === examDate);
  // "window:<date>", "other" or "none".
  const [dateMode, setDateMode] = useState<string>(examDate ? (matching ? `window:${examDate}` : "other") : "none");
  const [otherDate, setOtherDate] = useState(examDate && !matching ? examDate : "");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saved">("idle");
  const [pending, start] = useTransition();

  const date = choice !== "cpss" ? saved.date : dateMode.startsWith("window:") ? dateMode.slice(7) : dateMode === "other" ? otherDate || null : null;
  const changed = choice !== saved.goal || (choice === "cpss" && date !== saved.date);

  function save() {
    setError(null);
    if (choice === "cpss" && dateMode === "other" && (!otherDate || otherDate < today)) {
      setError("Please choose today or a later date, or pick “Not sure yet”.");
      return;
    }
    start(async () => {
      const problem = await saveGoalAndDate(choice, choice === "cpss" ? date : null);
      if (problem) {
        setError(problem);
        return;
      }
      setSaved({ goal: choice, date: choice === "cpss" ? date : saved.date });
      setStatus("saved");
      router.refresh();
    });
  }

  const tile = (selected: boolean) =>
    cn(
      "flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
      selected ? "border-primary bg-secondary ring-1 ring-primary" : "border-border bg-card hover:border-primary/40",
    );

  return (
    <div className="grid gap-5">
      <fieldset className="grid gap-3">
        <legend className="mb-3 text-sm font-semibold text-heading">My goal</legend>
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="My goal">
          {OPTIONS.map(({ value, label, description, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={choice === value}
              onClick={() => {
                setChoice(value);
                setStatus("idle");
              }}
              className={tile(choice === value)}
            >
              <Icon aria-hidden className="size-6 shrink-0 text-primary" />
              <span>
                <span className="block font-semibold text-heading">{label}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      {choice === "cpss" ? (
        <fieldset className="grid gap-3">
          <legend className="mb-1 text-sm font-semibold text-heading">My exam sitting</legend>
          <p className="-mt-1 text-sm text-muted-foreground">
            The CPSS sittings we know of. Register with AAOIFI before the deadline.
          </p>
          <div className="grid gap-2" role="radiogroup" aria-label="My exam sitting">
            {windows.map((w) => {
              const value = `window:${w.examDate}`;
              return (
                <button
                  key={w.id}
                  type="button"
                  role="radio"
                  aria-checked={dateMode === value}
                  onClick={() => {
                    setDateMode(value);
                    setStatus("idle");
                  }}
                  className={tile(dateMode === value)}
                >
                  <CalendarDays aria-hidden className="size-5 shrink-0 text-primary" />
                  <span>
                    <span className="block font-semibold text-heading">
                      {w.label} · {longDate(w.examDate)}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {w.registrationDeadline ? `Register by ${longDate(w.registrationDeadline)}` : "Registration date not known yet"}
                      {w.note ? ` · ${w.note}` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={dateMode === "other"}
              onClick={() => {
                setDateMode("other");
                setStatus("idle");
              }}
              className={tile(dateMode === "other")}
            >
              <CalendarDays aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="font-semibold text-heading">Another date</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={dateMode === "none"}
              onClick={() => {
                setDateMode("none");
                setStatus("idle");
              }}
              className={tile(dateMode === "none")}
            >
              <span className="font-semibold text-heading">Not sure yet</span>
            </button>
          </div>
          {dateMode === "other" ? (
            <div className="grid gap-2">
              <Label htmlFor="exam-date" className="text-base">
                Exam date
              </Label>
              <Input
                id="exam-date"
                type="date"
                value={otherDate}
                min={today}
                onChange={(e) => {
                  setOtherDate(e.target.value);
                  setStatus("idle");
                }}
                className="h-12 text-base md:text-base"
              />
            </div>
          ) : null}
          {windows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sittings are listed yet. Use “Another date” for now.</p>
          ) : null}
        </fieldset>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={save} disabled={pending || !changed}>
          {pending ? "Saving…" : "Save my goal"}
        </Button>
        {status === "saved" && !changed ? (
          <span role="status" className="flex items-center gap-1 text-sm text-valid-strong">
            <Check aria-hidden className="size-4" />
            Saved
          </span>
        ) : changed ? (
          <span className="text-sm text-muted-foreground">Not saved yet</span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-invalid-strong">
          {error}
        </p>
      ) : null}

      {saved.goal === "cpss" && saved.date ? <ExamCountdown examDate={saved.date} today={today} /> : null}
    </div>
  );
}
