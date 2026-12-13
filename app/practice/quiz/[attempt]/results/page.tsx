import { RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { ResultCard } from "@/components/learning/result-card";
import { BackLink } from "@/components/study/back-link";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getStandard } from "@/lib/content/load";
import { buildPracticeResults, getPracticeAttempt } from "@/lib/practice/quiz";
import { practiceRoutes } from "@/lib/practice/routes";
import { PRACTICE_DIFFICULTY_LABELS } from "@/lib/practice/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Practice results" };

type Props = PageProps<"/practice/quiz/[attempt]/results">;

export default function PracticeResultsPage({ params }: Props) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading your results…</p>}>
        <Results params={params} />
      </Suspense>
    </PageShell>
  );
}

async function Results({ params }: Pick<Props, "params">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { attempt: id } = await params;
  const supabase = await createClient();
  let attempt;
  try {
    attempt = await getPracticeAttempt(supabase, user.id, id);
  } catch {
    return <Notice tone="warning" title="Results could not be loaded">Please try again in a moment.</Notice>;
  }
  if (!attempt) notFound();
  if (!attempt.submitted_at) redirect(practiceRoutes.quiz(attempt.id));

  const items = buildPracticeResults(attempt);
  const correct = items.filter((i) => i.isCorrect).length;
  const percent = Math.round((correct / Math.max(1, items.length)) * 100);
  const standard = getStandard(attempt.standard);
  const wrong = items.length - correct;

  return (
    <div>
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <section aria-labelledby="score-heading" className="surface mt-4 p-6 md:p-8">
        <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">
          Practice · {standard?.label ?? attempt.standard} · {PRACTICE_DIFFICULTY_LABELS[attempt.difficulty]}
        </p>
        <h1 id="score-heading" className="mt-2 flex flex-wrap items-baseline gap-x-3 text-[2rem] leading-tight font-semibold tracking-tight">
          <span className="font-serif text-5xl text-heading tabular-nums">{percent}%</span>
          <span className="font-sans text-lg font-normal text-foreground/80">
            {correct} of {items.length} correct
          </span>
        </h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          {wrong > 0
            ? `${wrong === 1 ? "The question" : `The ${wrong} questions`} you missed ${wrong === 1 ? "is" : "are"} in your daily review from tomorrow. `
            : "Every answer right. "}
          Practice doesn&apos;t change your lesson progress.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href={practiceRoutes.setup({ standard: attempt.standard, lessons: attempt.lessons.join(",") })}>
              <RotateCcw aria-hidden />
              Practise again
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={practiceRoutes.home}>Back to Practice</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="answers-heading" className="mt-10">
        <h2 id="answers-heading" className="text-2xl font-semibold tracking-tight">Your answers</h2>
        <ol className="mt-4 grid gap-4">
          {items.map((item, i) => (
            <li key={i}>
              <ResultCard item={item} number={i + 1} standard={attempt.standard} lesson={item.lesson} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
