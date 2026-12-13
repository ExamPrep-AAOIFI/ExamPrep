import type { Metadata } from "next";

import { PageHeader } from "@/components/study/page-header";
import { StandardCard } from "@/components/study/standard-card";
import { getLessons, getStandards } from "@/lib/content/load";

export const metadata: Metadata = {
  title: "Learn",
};

export default function LearnPage() {
  const standards = getStandards();

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 animate-fade-in px-4 pt-8 pb-20 sm:px-6 md:pt-12">
      <PageHeader
        title="Learn"
        meta="Pick a standard to see its lessons, key points and terms."
      />
      <section aria-labelledby="standards-heading" className="mt-10">
        <h2 id="standards-heading" className="sr-only">
          Standards
        </h2>
        <ul className="grid gap-4">
          {standards.map((s) => (
            <li key={s.slug}>
              <StandardCard standard={s} lessonCount={getLessons(s.slug).length} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
