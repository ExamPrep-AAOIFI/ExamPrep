"use client";

import { BookOpenText, GraduationCap } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useState } from "react";

import { setExamDate, setGoal } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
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
  const error = goalSetting.error ?? exam.error;

  return (
    <div className="grid gap-5">
      <RadioGroup.Root
        aria-label="My goal"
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
          <form
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              exam.change(date || null);
            }}
          >
            <div className="grid flex-1 gap-2">
              <Label htmlFor="exam-date" className="text-base">
                Exam date
              </Label>
              <Input
                id="exam-date"
                type="date"
                value={date}
                min={today}
                onChange={(e) => setDate(e.target.value)}
                className="h-12 text-base md:text-base"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              variant="outline"
              disabled={exam.pending || date === (savedDate ?? "")}
            >
              {exam.pending ? "Saving…" : "Save date"}
            </Button>
          </form>
          <SaveStatusText status={exam.status} className="text-sm text-muted-foreground empty:hidden" />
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
