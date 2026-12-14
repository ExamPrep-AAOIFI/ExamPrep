import { ArrowRight, Award, BookOpen, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { startStandardTest } from "@/app/standards/[standard]/test/actions";
import { Notice } from "@/components/learning/notice";
import { ResultCard } from "@/components/learning/result-card";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { BackLink } from "@/components/study/back-link";
import { ClauseChip } from "@/components/study/clause-chip";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/profile";
import { getMyCertificate } from "@/lib/certificates/data";
import { certificateRoutes } from "@/lib/certificates/routes";
import { getLesson, getStandard, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { STANDARD_TEST_PASS_MARK } from "@/lib/learning/settings";
import { getTest, testResults } from "@/lib/learning/standard-test";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { CelebrateOnce } from "@/components/celebrate/celebrate-once";
import { inPathwayOrder } from "@/lib/content/pathway";

export const metadata: Metadata = {
  title: "Standard test results",
};

type Props = PageProps<"/standards/[standard]/test/results/[attempt]">;

export default function StandardTestResultsPage({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pt-10">
      <Suspense
        fallback={
          <p className="text-muted-foreground" role="status">
            Loading your results…
          </p>
        }
      >
        <Results params={params} />
      </Suspense>
    </main>
  );
}

async function Results({ params }: Pick<Props, "params">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { standard: slug, attempt: attemptId } = await params;
  const standard = getStandard(slug);
  if (!standard) notFound();

  // The student's own attempt, read through row-level security.
  const supabase = await createClient();
  let test;
  try {
    test = await getTest(supabase, user.id, attemptId);
  } catch {
    return (
      <Notice tone="warning" title="Results could not be loaded">
        Please try again in a moment.
      </Notice>
    );
  }
  if (!test || test.standard !== slug) notFound();
  if (!test.submitted_at) redirect(routes.standardTest(slug));

  const items = testResults(test);
  const correct = items.filter((i) => i.isCorrect).length;
  const percent = Math.round((correct / Math.max(1, items.length)) * 100);
  const passed = test.passed === true;

  const list = inPathwayOrder(getStandards());
  const next = list[list.findIndex((s) => s.slug === slug) + 1];
  const certificate = passed && !next ? await getMyCertificate(supabase, user.id) : null;

  // Sections to re-read: one link per lesson part with a wrong answer.
  const reread = new Map<string, { href: string; title: string; clauses: Set<string> }>();
  for (const item of items) {
    if (item.isCorrect) continue;
    const found = getLesson(slug, item.lesson);
    const id = item.sectionHeading ?? "";
    const heading = found?.lesson.toc.find((t) => t.id === id);
    const mapKey = `${item.lesson}#${id}`;
    const entry = reread.get(mapKey) ?? {
      href: heading ? `${routes.lesson(slug, item.lesson)}#${id}` : routes.lesson(slug, item.lesson),
      title: `Lesson ${item.lesson}: ${heading?.text ?? "from the start"}`,
      clauses: new Set<string>(),
    };
    item.clause.split(/[,;]/).forEach((c) => c.trim() && entry.clauses.add(c.trim()));
    reread.set(mapKey, entry);
  }

  return (
    <div className="animate-fade-in">
      {passed ? (
        <CelebrateOnce
          id={`standard:${slug}`}
          title={`${standard.label} completed`}
          line={certificate ? "And every standard is done. Your certificate is ready." : "MashaAllah. On to the next one."}
        />
      ) : null}
      <BackLink href={routes.standard(slug)}>{standard.label}</BackLink>

      <section
        aria-labelledby="score-heading"
        className={cn(
          "mt-4 rounded-xl border p-6 shadow-soft md:p-8",
          passed ? "border-valid bg-valid-soft" : "border-warning bg-warning-soft",
        )}
      >
        <p
          className={cn(
            "text-sm font-semibold tracking-[0.12em] uppercase",
            passed ? "text-valid-strong" : "text-warning-strong",
          )}
        >
          {standard.label} · Standard test
        </p>
        <h1 id="score-heading" className="mt-2 text-[2rem] leading-tight font-semibold tracking-tight">
          {passed ? "Standard completed" : "Not passed yet"}
        </h1>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-serif text-5xl font-semibold text-heading tabular-nums">{percent}%</span>
          <span className="text-lg text-foreground/80">
            {correct} of {items.length} correct · {Math.round(STANDARD_TEST_PASS_MARK * 100)}% to pass
          </span>
        </p>
        <p className={cn("mt-4 leading-relaxed", passed ? "text-valid-strong" : "text-warning-strong")}>
          {passed
            ? next
              ? `${standard.label} is complete. ${next.label} is now open.`
              : certificate
                ? "You have completed every standard. Your certificate is ready."
                : "You have completed every standard available now."
            : "Re-read the sections below, then try a new set of questions."}
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {passed && next ? (
            <Button asChild size="lg">
              <Link href={routes.standard(next.slug)}>
                Go to {next.label}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          ) : null}
          {certificate && !certificate.revokedAt ? (
            <Button asChild size="lg">
              <Link href={certificateRoutes.mine}>
                <Award aria-hidden />
                View my certificate
              </Link>
            </Button>
          ) : null}
          {!passed ? (
            <form action={startStandardTest.bind(null, slug)}>
              <StartQuizButton className="w-full">
                <RotateCcw aria-hidden />
                Try again
              </StartQuizButton>
            </form>
          ) : null}
          <Button asChild variant="outline" size="lg">
            <Link href={routes.standard(slug)}>Back to {standard.label}</Link>
          </Button>
        </div>
      </section>

      {reread.size > 0 ? (
        <section aria-labelledby="reread-heading" className="mt-10">
          <h2 id="reread-heading" className="text-2xl font-semibold tracking-tight">
            Re-read these sections
          </h2>
          <ul className="mt-4 grid gap-3">
            {[...reread.values()].map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  className="group flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-soft transition-colors hover:border-primary/40"
                >
                  <BookOpen aria-hidden className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-heading">{r.title}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {[...r.clauses].map((c) => (
                        <ClauseChip key={c} clause={c} />
                      ))}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="answers-heading" className="mt-10">
        <h2 id="answers-heading" className="text-2xl font-semibold tracking-tight">
          Your answers
        </h2>
        <ol className="mt-4 grid gap-4">
          {items.map((item, i) => (
            <li key={i}>
              <ResultCard item={item} number={i + 1} standard={slug} lesson={item.lesson} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
