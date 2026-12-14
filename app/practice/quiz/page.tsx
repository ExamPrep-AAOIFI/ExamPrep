import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { PracticeSetup } from "@/components/practice/practice-setup";
import { BackLink } from "@/components/study/back-link";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getLessons } from "@/lib/content/load";
import { getPracticeChoices } from "@/lib/practice/data";
import { practiceRoutes } from "@/lib/practice/routes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Practice quiz" };

type Props = PageProps<"/practice/quiz">;

export default function PracticeQuizSetupPage({ searchParams }: Props) {
  return (
    <PageShell width="narrow">
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">Practice quiz</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        Questions drawn and graded like a lesson quiz. Your lesson progress stays as it is.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
          <Setup searchParams={searchParams} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Setup({ searchParams }: Pick<Props, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const query = await searchParams;
  const supabase = await createClient();
  let standards;
  try {
    standards = await getPracticeChoices(supabase, user.id);
  } catch (error) {
    console.error("[practice] choices failed", { error });
    return <Notice tone="warning" title="Practice could not be loaded">Please try again in a moment.</Notice>;
  }
  if (standards.length === 0) {
    return <Notice title="Pass a lesson quiz first">Practice quizzes use the lessons you have passed.</Notice>;
  }
  const lessons = String(query.lessons ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const slug = typeof query.standard === "string" ? query.standard : undefined;
  // "Practise this" from Progress: one part of one passed lesson.
  let section;
  if (slug && lessons.length === 1 && typeof query.section === "string") {
    const heading = getLessons(slug)[lessons[0] - 1]?.toc.find((t) => t.id === query.section);
    if (heading) {
      section = {
        id: heading.id,
        title: heading.text,
        href: practiceRoutes.setup({ standard: slug, lessons: String(lessons[0]) }),
      };
    }
  }
  return <PracticeSetup key={section?.id ?? "all"} standards={standards} initial={{ standard: slug, lessons, section }} />;
}
