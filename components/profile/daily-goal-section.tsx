"use client";

import { Flame, Trophy } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useState } from "react";

import { setDailyGoal } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DAILY_GOALS, type DailyGoal } from "@/lib/auth/profile-types";
import type { StreakSummary } from "@/lib/profile/dates";

import { SaveStatusText, useSavedValue } from "./use-saved-value";

/** Daily goal (5–20 minutes), minutes today, current and best streak. */
export function DailyGoalSection({
  goal,
  streak,
}: {
  goal: DailyGoal;
  streak: StreakSummary;
}) {
  const { value: optimistic, change, status, error } = useSavedValue<DailyGoal>(goal, setDailyGoal);
  // The choice is confirmed with "Set my goal" (round 2: no silent saving here).
  const [choice, setChoice] = useState<DailyGoal>(goal);
  const unsaved = choice !== optimistic;
  const today = Math.min(streak.minutesToday, 999);

  return (
    <div className="grid gap-6">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p id="daily-goal-label" className="text-sm font-semibold text-heading">
            Minutes a day
          </p>
          <SaveStatusText status={status} className="text-sm text-muted-foreground" />
        </div>
        <RadioGroup.Root
          aria-labelledby="daily-goal-label"
          value={String(choice)}
          orientation="horizontal"
          onValueChange={(v) => setChoice(Number(v) as DailyGoal)}
          className="mt-2.5 grid grid-cols-4 gap-1 rounded-full border border-hairline bg-muted p-1"
        >
          {DAILY_GOALS.map((m) => (
            <RadioGroup.Item
              key={m}
              value={String(m)}
              aria-label={`${m} minutes`}
              className="min-h-12 rounded-full text-base font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=checked]:bg-surface-raised data-[state=checked]:text-primary data-[state=checked]:shadow-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
            >
              {m}
              <span aria-hidden className="ml-0.5 text-xs font-medium">min</span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <Button size="lg" className="mt-3 w-full sm:w-auto" onClick={() => change(choice)} variant={unsaved ? "default" : "outline"}>
          {unsaved ? "Set my goal" : "Goal set"}
        </Button>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-invalid-strong">
            {error}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <span id="today-label" className="text-[0.9375rem] font-semibold">
            Today
          </span>
          <span className="tabular-nums text-muted-foreground">
            <span className="font-serif text-lg font-semibold text-heading">{today}</span> / {optimistic} min
            {today >= optimistic ? " · goal met" : ""}
          </span>
        </div>
        <Progress value={(today / optimistic) * 100} tone="gold" aria-labelledby="today-label" />
        <p className="text-sm text-muted-foreground">
          Time on lessons, quizzes and practice counts while the page is open on screen.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <Stat icon={<Flame aria-hidden className="size-5" />} label="Current streak" value={streak.current} />
        <Stat icon={<Trophy aria-hidden className="size-5" />} label="Best streak" value={streak.best} />
      </dl>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted/60 p-4">
      <dt className="flex items-center gap-1.5 text-sm font-medium text-gold-strong">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 font-serif text-2xl font-semibold text-heading tabular-nums">
        {value} <span className="font-sans text-base font-normal text-muted-foreground">day{value === 1 ? "" : "s"}</span>
      </dd>
    </div>
  );
}
