"use client";

import { BookOpenText, GraduationCap } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useEffect, useRef, useState } from "react";

import { setExamDate, setGoal } from "@/app/profile/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Goal } from "@/lib/auth/profile-types";

import { ExamCountdown } from "./exam-countdown";
import { SaveStatusText, useSavedValue } from "./use-saved-value";

const OPTIONS: { value: Goal; label: string; description: string; icon: typeof BookOpenText }[] = [
  { value: "learn", label: "Learn Islamic finance", description: "Study at your own pace.", icon: BookOpenText },
  { value: "cpss", label: "Prepare for CPSS", description: "Work towards an exam date.", icon: GraduationCap },
];

/** My goal: learn, or prepare for the CPSS exam (with a date and countdown). */
export function GoalSection({
  goal,
  examDate,
  today,
}: {
  goal: Goal;
  examDate: string | null;
  today: string;
}) {
  const goalSetting = useSavedValue<Goal>(goal, setGoal);
  const exam = useSavedValue<string | null>(examDate, setExamDate);
  const optimisticGoal = goalSetting.value;
  const savedDate = exam.value;
  const [date, setDate] = useState(examDate ?? "");
  const [dateProblem, setDateProblem] = useState<string | null>(null);
  const error = goalSetting.error ?? exam.error;

  // The exam date saves itself: shortly after the last change, once it is
  // a whole date (typing a year digit by digit gives "0002-…", "0020-…").
  const timer = useRef<number | undefined>(undefined);
  const { change: changeExam } = exam;
  const lastSent = useRef(examDate ?? "");
  const waiting = useRef<string | null>(null);
  // Leaving the page before the delay ends still saves the date.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (waiting.current !== null) void setExamDate(waiting.current || null);
    },
    [],
  );
  function onDateChange(value: string) {
    setDate(value);
    window.clearTimeout(timer.current);
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < today)) {
      waiting.current = null;
      setDateProblem(value && value < today ? "Please choose today or a later date." : null);
      return;
    }
    setDateProblem(null);
    waiting.current = value === lastSent.current ? null : value;
    timer.current = window.setTimeout(() => {
      waiting.current = null;
      if (value === lastSent.current) return;
      lastSent.current = value;
      changeExam(value || null);
    }, 700);
  }

  return (
    <div className="grid gap-5">
      <div className="-mb-2 flex items-baseline justify-between gap-3">
        <p id="goal-label" className="text-sm font-semibold text-heading">
          My goal
        </p>
        <SaveStatusText status={goalSetting.status} className="text-sm text-muted-foreground" />
      </div>
      <RadioGroup.Root
        aria-labelledby="goal-label"
        value={optimisticGoal}
        onValueChange={(v) => goalSetting.change(v as Goal)}
        className="grid gap-3 sm:grid-cols-2"
      >
        {OPTIONS.map(({ value, label, description, icon: Icon }) => (
          <RadioGroup.Item
            key={value}
            value={value}
            className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
          >
            <Icon aria-hidden className="size-6 shrink-0 text-primary" />
            <span>
              <span className="block font-semibold text-heading">{label}</span>
              <span className="block text-sm text-muted-foreground">{description}</span>
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>

      {optimisticGoal === "cpss" ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="exam-date" className="text-base">
                Exam date
              </Label>
              <SaveStatusText status={exam.status} className="text-sm text-muted-foreground" />
            </div>
            <Input
              id="exam-date"
              type="date"
              value={date}
              min={today}
              onChange={(e) => onDateChange(e.target.value)}
              aria-describedby="exam-date-hint"
              aria-invalid={dateProblem ? true : undefined}
              className="h-12 text-base md:text-base"
            />
            <p id="exam-date-hint" className={dateProblem ? "text-sm text-invalid-strong" : "text-sm text-muted-foreground"}>
              {dateProblem ?? "Saved automatically. Clear it if you haven't booked yet."}
            </p>
          </div>
          {savedDate ? <ExamCountdown examDate={savedDate} today={today} /> : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-invalid-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
