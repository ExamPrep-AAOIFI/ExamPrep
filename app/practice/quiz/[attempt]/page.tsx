import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { submitPractice } from "@/app/practice/actions";
import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { QuizForm } from "@/components/learning/quiz-form";
import { BackLink } from "@/components/study/back-link";
import { getCurrentUser } from "@/lib/auth/profile";
import { getStandard } from "@/lib/content/load";
import { getPracticeAttempt, practiceViews } from "@/lib/practice/quiz";
import { practiceRoutes } from "@/lib/practice/routes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Practice quiz" };

type Props = PageProps<"/practice/quiz/[attempt]">;

export default function PracticeAttemptPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-1 flex-col px-4 pt-6 sm:px-6 md:pt-10">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading the quiz…</p>}>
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
  let attempt;
  try {
    attempt = await getPracticeAttempt(supabase, user.id, id);
  } catch {
    return <Notice tone="warning" title="The quiz could not be loaded">Please try again in a moment.</Notice>;
  }
  if (!attempt) notFound();
  if (attempt.submitted_at) redirect(practiceRoutes.results(attempt.id));
  const standard = getStandard(attempt.standard);
  const lessons = attempt.lessons.length === 1 ? `Lesson ${attempt.lessons[0]}` : `Lessons ${attempt.lessons.join(", ")}`;

  return (
    <div className="flex flex-1 flex-col">
      <ActivityTracker />
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <p className="mt-3 text-sm font-semibold tracking-[0.12em] text-primary uppercase">
        Practice · {standard?.label ?? attempt.standard} · {lessons}
      </p>
      <div className="mt-6 flex flex-1 flex-col">
        <QuizForm attemptId={attempt.id} questions={practiceViews(attempt)} submit={submitPractice} />
      </div>
    </div>
  );
}
