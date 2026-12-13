import { CircleCheck, CircleX, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader, Pill } from "@/components/admin/admin-ui";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllLessons, getAnyStandard } from "@/lib/content/load";
import { getQuestions } from "@/lib/learning/questions";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../../../loading-text";

export const metadata: Metadata = { title: "Quiz questions" };

/*
 * A lesson's quiz questions with their answers, for reviewers and admins
 * (reports on a question link here, to #q-<id>). Rendered on the server
 * per request after the role check: question data never reaches student
 * pages.
 */
export default function QuestionsPage({ params }: PageProps<"/admin/questions/[standard]/[lesson]">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Questions params={params} />
      </Suspense>
    </PageShell>
  );
}

const TYPE_LABELS: Record<string, string> = {
  true_false: "True or false",
  mcq: "Multiple choice",
  which_clause: "Which clause",
  scenario: "Scenario",
};

async function Questions({ params }: Pick<PageProps<"/admin/questions/[standard]/[lesson]">, "params">) {
  await requireStaff();
  const { standard: slug, lesson } = await params;
  const position = Number(lesson);
  const standard = getAnyStandard(slug);
  const found = standard && Number.isInteger(position) ? getAllLessons(slug)[position - 1] : undefined;
  if (!standard || !found) notFound();
  const questions = getQuestions(slug, position);

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title={`${standard.label}, Lesson ${position} quiz`}
        description={`${found.title} · ${questions.length} questions`}
      />
      <ol className="mt-6 grid gap-4">
        {questions.map((q, i) => (
          <li key={q.id} id={`q-${q.id}`} className="surface scroll-mt-24 p-4 target:ring-2 target:ring-primary md:p-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-semibold text-heading tabular-nums">{i + 1}.</span>
              <code className="text-xs">{q.id}</code>
              <Pill>{TYPE_LABELS[q.type] ?? q.type}</Pill>
              <Pill tone={q.difficulty === "hard" ? "warning" : q.difficulty === "easy" ? "valid" : "info"}>
                {q.difficulty}
              </Pill>
              <span>Clause {q.clause}</span>
              <Link
                href={adminRoutes.editQuestion(slug, position, q.id)}
                className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-medium text-primary hover:bg-secondary/40"
              >
                <PencilLine aria-hidden className="size-4" />
                Edit
              </Link>
            </div>
            <p className="mt-3 text-[1.0625rem] leading-relaxed font-medium text-heading">{q.prompt}</p>
            {q.type === "true_false" ? (
              <p className="mt-2 text-[0.9375rem]">
                Answer: <strong>{q.answer ? "True" : "False"}</strong>
              </p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {q.options.map((o, j) => (
                  <li
                    key={j}
                    className={cn(
                      "rounded-lg border px-3.5 py-2.5 text-[0.9375rem]",
                      o.correct ? "border-valid/60 bg-valid-soft" : "border-border",
                    )}
                  >
                    <span className="flex gap-2">
                      {o.correct ? (
                        <CircleCheck aria-label="Correct" className="mt-0.5 size-4 shrink-0 text-valid-strong" />
                      ) : (
                        <CircleX aria-label="Wrong" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span>
                        <span className="block text-heading">{o.text}</span>
                        {o.why ? <span className="mt-0.5 block text-sm text-muted-foreground">{o.why}</span> : null}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {q.explanation ? (
              <p className="mt-3 border-l-2 border-info pl-3 text-[0.9375rem] leading-relaxed">
                <span className="font-semibold text-info-strong">Explanation: </span>
                {q.explanation}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </>
  );
}
