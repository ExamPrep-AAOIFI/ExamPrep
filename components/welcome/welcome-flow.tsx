"use client";

import { ArrowRight, BookOpenText, ChevronUp, GraduationCap, Presentation, Sparkles, Landmark } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { LEARNER_ROLE_LABELS, type Goal, type LearnerRole } from "@/lib/auth/profile-types";
import { DISCLAIMER_SHORT } from "@/lib/legal";
import { markWelcomed, readWelcome, saveWelcome } from "@/lib/welcome";

import { ChoiceList } from "./choice-list";
import { GuidePlayer } from "./guide-player";
import { GUIDE_SLIDES } from "./guide-slides";
import { StepHeader } from "./step-header";

const ROLE_ICONS: Record<LearnerRole, React.ReactNode> = {
  studying: <GraduationCap />,
  working: <Landmark />,
  teaching: <Presentation />,
  curious: <Sparkles />,
};

type Step = "welcome" | "guide" | "role" | "goal" | "account";

/**
 * The first visit, before sign-up: welcome, the showcase guide, "What
 * brings you to StudyHub?", the goal, then create an account (or log in).
 * Answers wait on the device (lib/welcome.ts) until /onboarding saves them.
 */
export function WelcomeFlow({ sampleHref }: { sampleHref: string | null }) {
  const [step, setStep] = useState<Step>("welcome");
  const [role, setRole] = useState<LearnerRole | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  // Swipe up on the splash to begin (the Begin button does the same).
  const swipeFrom = useRef<number | null>(null);

  useEffect(() => {
    markWelcomed();
    const saved = readWelcome();
    /* eslint-disable react-hooks/set-state-in-effect -- reads storage once, after hydration */
    if (saved.role) setRole(saved.role);
    if (saved.goal) setGoal(saved.goal);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  if (step === "welcome") {
    return (
      <>
      {/* Outside the fading box: an animated parent would clip the fixed arc. */}
      <div aria-hidden className="welcome-arc" />
      <div
        className="relative flex flex-1 animate-fade-in flex-col items-center justify-center text-center"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") swipeFrom.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (swipeFrom.current === null) return;
          const dy = e.clientY - swipeFrom.current;
          swipeFrom.current = null;
          if (dy < -60) setStep("guide");
        }}
      >
        <span className="surface surface-raised grid size-28 place-items-center shadow-lift">
          <BrandMark className="size-16" />
        </span>
        <p className="mt-8 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">StudyHub</p>
        <h1 className="mt-3 max-w-sm text-[2.5rem] leading-[1.05] font-normal text-heading">
          The Shari&apos;ah Standards, one calm lesson at a time
        </h1>
        <p className="mt-5 max-w-sm text-lg text-muted-foreground">
          Learn Islamic finance through AAOIFI&apos;s Shari&apos;ah Standards in plain English, and prepare for the
          CPSS exam if you wish.
        </p>
        <div className="mt-10 grid w-full max-w-sm gap-3">
          <p aria-hidden className="flex flex-col items-center text-sm text-muted-foreground">
            <ChevronUp className="size-5 animate-nudge-up" />
            Swipe up to begin
          </p>
          <Button size="lg" onClick={() => setStep("guide")}>
            Begin
            <ArrowRight aria-hidden />
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/login">I already have an account</Link>
          </Button>
        </div>
        <p className="mt-10 max-w-sm text-xs text-muted-foreground">{DISCLAIMER_SHORT}</p>
      </div>
      </>
    );
  }

  if (step === "guide") {
    return <GuidePlayer slides={GUIDE_SLIDES} doneLabel="Continue" onDone={() => setStep("role")} />;
  }

  if (step === "role") {
    return (
      <Question step={0} onBack={() => setStep("guide")} title="What brings you to StudyHub?" line="We'll shape your path around it. You can change it any time.">
        <ChoiceList
          label="What brings you to StudyHub?"
          value={role}
          onChange={(v) => {
            setRole(v);
            saveWelcome({ role: v });
          }}
          options={(Object.keys(LEARNER_ROLE_LABELS) as LearnerRole[]).map((r) => ({
            value: r,
            label: LEARNER_ROLE_LABELS[r].label,
            description: LEARNER_ROLE_LABELS[r].description,
            icon: ROLE_ICONS[r],
          }))}
        />
        <Button size="lg" className="mt-6 w-full" disabled={!role} onClick={() => setStep("goal")}>
          Continue
          <ArrowRight aria-hidden />
        </Button>
      </Question>
    );
  }

  if (step === "goal") {
    return (
      <Question step={1} onBack={() => setStep("role")} title="What's your goal?" line="Both paths use the same lessons. The CPSS path adds an exam plan.">
        <ChoiceList
          label="What's your goal?"
          value={goal}
          onChange={(v) => {
            setGoal(v);
            saveWelcome({ goal: v });
          }}
          options={[
            { value: "cpss", label: "Pass the CPSS exam", description: "Themed modules, quizzes and a study plan to your exam date", icon: <GraduationCap /> },
            { value: "learn", label: "Learn Islamic finance", description: "Read every standard freely, at your own pace (no quizzes)", icon: <BookOpenText /> },
          ]}
        />
        <Button size="lg" className="mt-6 w-full" disabled={!goal} onClick={() => setStep("account")}>
          Continue
          <ArrowRight aria-hidden />
        </Button>
      </Question>
    );
  }

  return (
    <Question step={2} onBack={() => setStep("goal")} title="Create your free account" line="Your progress, streak and plan are saved to your account, on every device.">
      <div className="grid gap-3">
        <Button asChild size="lg">
          <Link href="/signup">
            Create account
            <ArrowRight aria-hidden />
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/login">Log in</Link>
        </Button>
        {sampleHref ? (
          <Button asChild variant="ghost" size="lg">
            <Link href={sampleHref}>Read a free lesson first</Link>
          </Button>
        ) : null}
      </div>
    </Question>
  );
}

function Question({
  step,
  onBack,
  title,
  line,
  children,
}: {
  step: number;
  onBack: () => void;
  title: string;
  line: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <StepHeader index={step} total={3} onBack={onBack} />
      <div key={step} className="flex flex-1 animate-fade-in flex-col justify-center py-6">
        <h1 className="text-[2rem] leading-[1.1] font-normal text-heading">{title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{line}</p>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
