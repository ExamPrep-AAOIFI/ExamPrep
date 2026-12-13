import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DuelForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import {
  DUEL_INVITE_SECONDS,
  LIVE_QUESTIONS,
  LIVE_SECONDS_PER_QUESTION,
  POINTS_PER_CORRECT,
  SPEED_BONUS_MAX,
} from "@/lib/challenge/settings";

export const metadata: Metadata = { title: "Challenge a friend" };

export default function DuelPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Challenge a friend"
        description={`A live duel: ${LIVE_QUESTIONS} questions, ${LIVE_SECONDS_PER_QUESTION} seconds each, both of you at the same time.`}
      />
      <Suspense fallback={null}>
        <Duel />
      </Suspense>
    </PageShell>
  );
}

async function Duel() {
  if (!(await getCurrentUser())) redirect("/login");
  return (
    <>
      <section className="surface mt-6 p-4 md:p-5">
        <DuelForm />
      </section>
      <ul className="mt-6 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-foreground/90">
        <li>They get a notification and have {Math.round(DUEL_INVITE_SECONDS / 60)} minutes to accept.</li>
        <li>
          {POINTS_PER_CORRECT} points for a right answer, plus up to {SPEED_BONUS_MAX} for answering fast.
        </li>
        <li>Keep this page open: the duel starts as soon as they accept.</li>
      </ul>
    </>
  );
}
