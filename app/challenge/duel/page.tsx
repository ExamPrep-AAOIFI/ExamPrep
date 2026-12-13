import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DuelForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import {
  DUEL_INVITE_SECONDS,
  LIVE_POINTS_PER_CORRECT,
  LIVE_QUESTION_COUNTS,
  LIVE_SECONDS_PER_QUESTION,
  SPEED_BONUS_MAX,
} from "@/lib/challenge/settings";

export const metadata: Metadata = { title: "Challenge a friend" };

export default function DuelPage({ searchParams }: PageProps<"/challenge/duel">) {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Challenge a friend"
        description={`A live duel on lessons you have both passed: ${LIVE_QUESTION_COUNTS.join(", ")} questions, ${LIVE_SECONDS_PER_QUESTION} seconds each, both of you at the same moment.`}
      />
      <Suspense fallback={null}>
        <Duel searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Duel({ searchParams }: { searchParams: PageProps<"/challenge/duel">["searchParams"] }) {
  if (!(await getCurrentUser())) redirect("/login");
  const { username } = await searchParams;
  const initial = typeof username === "string" ? username.slice(0, 40) : undefined;
  return (
    <>
      <section className="surface mt-6 p-4 md:p-5">
        <DuelForm initialUsername={initial} />
      </section>
      <ul className="mt-6 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-foreground/90">
        <li>They get a notification and have {Math.round(DUEL_INVITE_SECONDS / 60)} minutes to accept.</li>
        <li>
          {LIVE_POINTS_PER_CORRECT} points for a right answer, plus up to {SPEED_BONUS_MAX} for answering fast.
        </li>
        <li>After each question you both see the answer and why. If you lose the connection, open the duel again: you miss only the questions that passed meanwhile.</li>
      </ul>
    </>
  );
}
