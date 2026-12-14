import { BookOpen, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { ResultCard } from "@/components/learning/result-card";
import { BackLink } from "@/components/study/back-link";
import { Button } from "@/components/ui/button";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { routes } from "@/lib/content/routes";
import { breakdown, getMockAnswers, getMockAttempt, mockResults, timeTaken } from "@/lib/exam/attempts";
import { formatDuration } from "@/lib/exam/format";
import { MOCK_REREAD_LINKS } from "@/lib/exam/settings";
import { practiceRoutes } from "@/lib/practice/routes";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mock exam results" };

type Props = PageProps<"/practice/mock/[attempt]/results">;

export default function MockResultsPage({ params }: Props) {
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
  let attempt, answers;
  try {
    attempt = await getMockAttempt(supabase, user.id, id);
    answers = attempt ? await getMockAnswers(supabase, user.id, attempt.id) : [];
  } catch {
    return <Notice tone="warning" title="Results could not be loaded">Please try again in a moment.</Notice>;
  }
  if (!attempt) notFound();
  if (!attempt.submitted_at) redirect(practiceRoutes.mockExam(attempt.id));

  const items = mockResults(attempt, answers);
  const correct = attempt.correct ?? items.filter((i) => i.isCorrect).length;
  const total = attempt.total ?? items.length;
  const percent = Math.round((correct / Math.max(1, total)) * 100);
  const unanswered = items.filter((i) => i.chosen === null || i.chosen < 0).length;
  const seconds = timeTaken(attempt);
  const standards = breakdown(items);

  return (
    <div>
      <BackLink href={practiceRoutes.mock}>Mock exam</BackLink>
      <section aria-labelledby="score-heading" className="surface mt-4 p-6 md:p-8">
        <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">
          {attempt.paper ? `Mock ${attempt.paper}${attempt.mini ? " (mini)" : ""}` : attempt.mini ? "Mini mock" : "Mock exam"}
        </p>
        <h1 id="score-heading" className="mt-2 flex flex-wrap items-baseline gap-x-3 text-[2rem] leading-tight font-semibold tracking-tight">
          <span className="font-serif text-5xl text-heading tabular-nums">{percent}%</span>
          <span className="font-sans text-lg font-normal text-foreground/80">
            {correct} of {total} correct
          </span>
        </h1>
        {attempt.passed !== null ? (
          <p
            className={cn(
              "mt-3 inline-flex rounded-full px-3 py-1 text-sm font-semibold",
              attempt.passed ? "bg-valid-soft text-valid-strong" : "bg-invalid-soft text-invalid-strong",
            )}
          >
            {attempt.passed ? "Passed" : "Not passed"} · pass mark {attempt.pass_mark}%
          </p>
        ) : null}
        <dl className="mt-4 grid grid-cols-2 gap-3 text-[0.9375rem] sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Time taken</dt>
            <dd className="font-semibold tabular-nums">{seconds === null ? "—" : formatDuration(seconds)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Unanswered</dt>
            <dd className="font-semibold tabular-nums">{unanswered}</dd>
          </div>
          {attempt.duration_minutes ? (
            <div>
              <dt className="text-muted-foreground">Time limit</dt>
              <dd className="font-semibold tabular-nums">{attempt.duration_minutes} min</dd>
            </div>
          ) : null}
        </dl>
        {attempt.auto_submitted ? (
          <p className="mt-3 text-[0.9375rem] text-muted-foreground">
            The time ran out, so the exam was submitted with the answers you had saved.
          </p>
        ) : null}
        <p className="mt-3 text-[0.9375rem] text-muted-foreground">Mock exams don&apos;t change your lesson progress.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href={practiceRoutes.mock}>
              <RotateCcw aria-hidden />
              New mock exam
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={practiceRoutes.home}>Back to Practice</Link>
          </Button>
        </div>
      </section>

      <PageSection id="by-standard" title="By standard">
        <ul className="grid gap-3">
          {standards.map((s) => {
            const share = Math.round((s.correct / Math.max(1, s.total)) * 100);
            return (
              <li key={s.slug} className="surface p-4 md:p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-lg font-semibold">
                    {s.label} <span className="font-sans text-base font-normal text-muted-foreground">{s.title}</span>
                  </h3>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {s.correct}/{s.total}
                  </span>
                </div>
                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`${share}% correct`}
                >
                  <div className="h-full origin-left animate-grow-x rounded-full bg-primary" style={{ width: `${share}%` }} />
                </div>
                {s.reread.length > 0 ? (
                  <ul className="mt-3 grid gap-1">
                    {s.reread.slice(0, MOCK_REREAD_LINKS).map((r) => (
                      <li key={`${r.lesson}-${r.heading ?? ""}`}>
                        <Link
                          href={`${routes.lesson(s.slug, r.lesson)}${r.heading ? `#${r.heading}` : ""}`}
                          className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-primary underline-offset-4 hover:underline"
                        >
                          <BookOpen aria-hidden className="size-4 shrink-0" />
                          Re-read Lesson {r.lesson}
                          {r.clause ? ` (${r.clause})` : ""}
                          {r.misses > 1 ? ` · ${r.misses} missed` : ""}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-[0.9375rem] text-muted-foreground">Every answer right in this standard.</p>
                )}
              </li>
            );
          })}
        </ul>
      </PageSection>

      <PageSection id="answers" title="Review your answers">
        <ol className="grid gap-4">
          {items.map((item, i) => (
            <li key={i}>
              <ResultCard item={item} number={i + 1} standard={item.standard} lesson={0} letters />
            </li>
          ))}
        </ol>
      </PageSection>
    </div>
  );
}
