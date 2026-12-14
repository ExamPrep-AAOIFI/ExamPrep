import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { MockExamPlayer } from "@/components/practice/mock-exam-player";
import { BackLink } from "@/components/study/back-link";
import { getCurrentUser } from "@/lib/auth/profile";
import {
  getMockAnswers,
  getMockAttempt,
  gradeMockAttempt,
  isPastDeadline,
  mockQuestionViews,
  toDisplay,
} from "@/lib/exam/attempts";
import { practiceRoutes } from "@/lib/practice/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mock exam" };

type Props = PageProps<"/practice/mock/[attempt]">;

export default function MockAttemptPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-1 flex-col px-4 pt-6 sm:px-6 md:pt-10">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading the exam…</p>}>
        <Attempt params={params} />
      </Suspense>
    </main>
  );
}

async function Attempt({ params }: Pick<Props, "params">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { attempt: id } = await params;
  const supabase = await createClient();
  let attempt, answers;
  try {
    attempt = await getMockAttempt(supabase, user.id, id);
    answers = attempt ? await getMockAnswers(supabase, user.id, attempt.id) : [];
  } catch {
    return <Notice tone="warning" title="The exam could not be loaded">Please try again in a moment.</Notice>;
  }
  if (!attempt) notFound();
  if (attempt.submitted_at) redirect(practiceRoutes.mockResults(attempt.id));
  if (isPastDeadline(attempt)) {
    // The time ran out while the student was away: submit what was saved.
    const db = createAdminClient();
    if (db) await gradeMockAttempt(db, user.id, attempt, true);
    redirect(practiceRoutes.mockResults(attempt.id));
  }

  const serverNow = new Date().getTime();
  const byPosition = new Map(answers.map((a) => [a.position, a]));
  const initialAnswers = attempt.questions.map((pick, i) => toDisplay(pick, byPosition.get(i)?.answer ?? null));
  const initialFlags = attempt.questions.map((_, i) => byPosition.get(i)?.flagged ?? false);

  return (
    <div className="flex flex-1 flex-col">
      <ActivityTracker />
      <BackLink href={practiceRoutes.mock}>Mock exam</BackLink>
      <p className="mt-3 text-sm font-semibold tracking-[0.12em] text-primary uppercase">
        {attempt.paper ? `Mock ${attempt.paper}${attempt.mini ? " (mini)" : ""}` : attempt.mini ? "Mini mock" : "Mock exam"}
      </p>
      <div className="mt-4 flex flex-1 flex-col">
        <MockExamPlayer
          attemptId={attempt.id}
          questions={mockQuestionViews(attempt)}
          initialAnswers={initialAnswers}
          initialFlags={initialFlags}
          deadline={attempt.deadline_at ? new Date(attempt.deadline_at).getTime() : null}
          serverNow={serverNow}
        />
      </div>
    </div>
  );
}
