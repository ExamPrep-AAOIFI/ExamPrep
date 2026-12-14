"use client";

import {
  ArrowRight,
  BookOpenText,
  CalendarClock,
  Coffee,
  GraduationCap,
  Landmark,
  Moon,
  Presentation,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { completeOnboarding } from "@/app/onboarding/actions";
import { Celebration } from "@/components/celebrate/celebration";
import { HoldToBegin } from "@/components/celebrate/hold-to-begin";
import { Button } from "@/components/ui/button";
import { ChoiceList } from "@/components/welcome/choice-list";
import { StepHeader } from "@/components/welcome/step-header";
import { recoverFromStaleBuild } from "@/lib/offline/stale-build";
import {
  DAILY_GOALS,
  LEARNER_ROLE_LABELS,
  STUDY_TIME_LABELS,
  STUDY_TIMES,
  type DailyGoal,
  type Goal,
  type LearnerRole,
  type StudyTime,
} from "@/lib/auth/profile-types";
import { clearWelcome, readWelcome } from "@/lib/welcome";

export type WindowOption = { examDate: string; label: string; registrationDeadline: string | null };

const ROLE_ICONS: Record<LearnerRole, React.ReactNode> = {
  studying: <GraduationCap />,
  working: <Landmark />,
  teaching: <Presentation />,
  curious: <Sparkles />,
};
const TIME_ICONS: Record<StudyTime, React.ReactNode> = {
  fajr: <Sunrise />,
  morning: <Sun />,
  lunch: <Coffee />,
  evening: <Sunset />,
  night: <Moon />,
};

type Step = "role" | "goal" | "exam" | "daily" | "time" | "begin";

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

/**
 * After sign-up: confirm what brings them and their goal (prefilled from the
 * welcome), the exam window (CPSS), the daily goal, when they will study,
 * then "Hold to begin my journey" and the celebration.
 */
export function OnboardingFlow({
  firstName,
  initial,
  windows,
}: {
  firstName: string;
  initial: { role: LearnerRole | null; goal: Goal; examDate: string | null; dailyGoal: DailyGoal; studyTime: StudyTime | null };
  windows: WindowOption[];
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("role");
  const [role, setRole] = useState<LearnerRole | null>(initial.role);
  const [goal, setGoal] = useState<Goal | null>(initial.goal);
  const [examDate, setExamDate] = useState<string | null>(initial.examDate);
  const [daily, setDaily] = useState<DailyGoal>(initial.dailyGoal);
  const [studyTime, setStudyTime] = useState<StudyTime | null>(initial.studyTime);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [celebrating, setCelebrating] = useState(false);
  // A new key gives a fresh hold button after a failed save, so it can be held again.
  const [holdKey, setHoldKey] = useState(0);

  useEffect(() => {
    const saved = readWelcome();
    /* eslint-disable react-hooks/set-state-in-effect -- reads the welcome answers once, after hydration */
    if (!initial.role && saved.role) setRole(saved.role);
    if (saved.goal) setGoal(saved.goal);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [initial.role]);

  const order: Step[] = goal === "cpss" ? ["role", "goal", "exam", "daily", "time", "begin"] : ["role", "goal", "daily", "time", "begin"];
  const index = order.indexOf(step);
  const next = () => setStep(order[Math.min(order.length - 1, index + 1)]);
  const back = () => setStep(order[Math.max(0, index - 1)]);

  function begin() {
    setError(null);
    startSaving(async () => {
      let problem: string | null;
      try {
        problem = await completeOnboarding({
          role,
          goal: goal ?? "learn",
          examDate: goal === "cpss" ? examDate : null,
          dailyGoal: daily,
          studyTime,
        });
      } catch (e) {
        if (recoverFromStaleBuild(e)) return;
        problem = "We couldn't reach StudyHub. Check your connection and hold the button again.";
      }
      if (problem) {
        setError(problem);
        setHoldKey((k) => k + 1);
        return;
      }
      clearWelcome();
      setCelebrating(true);
    });
  }

  if (celebrating) {
    return (
      <Celebration
        title="Your journey starts today."
        line="Bismillah."
        onDone={() => {
          router.replace("/");
          router.refresh();
        }}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <StepHeader
        index={index}
        total={order.length}
        onBack={index > 0 && step !== "begin" ? back : undefined}
        // Only the steps that could already be skipped: the exam date ("Not
        // sure yet") and the study time.
        onSkip={
          step === "exam"
            ? () => {
                setExamDate(null);
                next();
              }
            : step === "time"
              ? () => {
                  setStudyTime(null);
                  next();
                }
              : undefined
        }
      />

      <div key={step} className="flex flex-1 animate-fade-in flex-col justify-center py-8">
        {step === "role" ? (
          <Step title={`Welcome, ${firstName}. What brings you to StudyHub?`} line="We'll shape your path around it. You can change it any time.">
            <ChoiceList
              label="What brings you to StudyHub?"
              value={role}
              onChange={setRole}
              options={(Object.keys(LEARNER_ROLE_LABELS) as LearnerRole[]).map((r) => ({
                value: r,
                label: LEARNER_ROLE_LABELS[r].label,
                description: LEARNER_ROLE_LABELS[r].description,
                icon: ROLE_ICONS[r],
              }))}
            />
            <Continue disabled={!role} onClick={next} />
          </Step>
        ) : null}

        {step === "goal" ? (
          <Step title="What's your goal?" line="Both paths use the same lessons. The CPSS path adds a plan to your exam day.">
            <ChoiceList
              label="What's your goal?"
              value={goal}
              onChange={setGoal}
              options={[
                { value: "cpss", label: "Pass the CPSS exam", description: "Themed modules, quizzes and a study plan to your exam date", icon: <GraduationCap /> },
                { value: "learn", label: "Learn Islamic finance", description: "Read every standard freely, at your own pace (no quizzes)", icon: <BookOpenText /> },
              ]}
            />
            <Continue disabled={!goal} onClick={next} />
          </Step>
        ) : null}

        {step === "exam" ? (
          <Step title="When is your exam?" line="Your plan counts back from this date. You can change it later.">
            <ChoiceList
              label="When is your exam?"
              value={examDate ?? "unsure"}
              onChange={(v) => setExamDate(v === "unsure" ? null : v)}
              options={[
                ...windows.map((w) => ({
                  value: w.examDate,
                  label: `${longDate(w.examDate)}`,
                  description: w.registrationDeadline
                    ? `${w.label} · register by ${longDate(w.registrationDeadline)}`
                    : w.label,
                  icon: <CalendarClock />,
                })),
                { value: "unsure", label: "Not sure yet", description: "You can choose a date later" },
              ]}
            />
            <Continue onClick={next} />
          </Step>
        ) : null}

        {step === "daily" ? (
          <Step title="Your daily goal" line="Small and steady beats long and rare. Even 10 minutes a day adds up.">
            <ChoiceList
              label="Your daily goal"
              value={String(daily)}
              onChange={(v) => setDaily(Number(v) as DailyGoal)}
              options={DAILY_GOALS.map((m) => ({
                value: String(m),
                label: `${m} minutes a day`,
                description: m === 5 ? "Gentle" : m === 10 ? "Steady" : m === 15 ? "Focused" : "Serious",
              }))}
            />
            <Button size="lg" className="mt-6 w-full" onClick={next}>
              Set my goal
              <ArrowRight aria-hidden />
            </Button>
          </Step>
        ) : null}

        {step === "time" ? (
          <Step title="When will you study?" line="People who pick a time keep going far more often. Reminders follow your choice.">
            <ChoiceList
              label="When will you study?"
              value={studyTime}
              onChange={setStudyTime}
              options={STUDY_TIMES.map((s) => ({ value: s, label: STUDY_TIME_LABELS[s], icon: TIME_ICONS[s] }))}
            />
            {/* "Skip for now" is in the header. */}
            <Continue onClick={next} />
          </Step>
        ) : null}

        {step === "begin" ? (
          <div className="text-center">
            <h1 className="text-[2.25rem] leading-[1.1] font-normal text-heading">You&apos;re ready</h1>
            <p className="mx-auto mt-3 max-w-sm text-lg text-muted-foreground">
              {daily} minutes a day{studyTime ? `, ${STUDY_TIME_LABELS[studyTime].toLowerCase()}` : ""}
              {goal === "cpss" && examDate ? `, towards your exam on ${longDate(examDate)}` : ""}.
            </p>
            <div className="mt-10">
              <HoldToBegin key={holdKey} label="Hold to begin my journey" onComplete={begin} disabled={saving} />
            </div>
            {error ? (
              <p role="alert" className="mt-6 text-invalid-strong">
                {error}
              </p>
            ) : (
              <p className="mt-6 text-sm text-muted-foreground">Press and hold the circle</p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Step({ title, line, children }: { title: string; line: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-[2rem] leading-[1.1] font-normal text-heading [overflow-wrap:anywhere]">{title}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{line}</p>
      <div className="mt-8">{children}</div>
    </>
  );
}

function Continue({ onClick, disabled = false, label = "Continue" }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return (
    <Button size="lg" className="mt-6 w-full" disabled={disabled} onClick={onClick}>
      {label}
      <ArrowRight aria-hidden />
    </Button>
  );
}
