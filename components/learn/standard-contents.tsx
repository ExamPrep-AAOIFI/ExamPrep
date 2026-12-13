import { CircleCheck, ChevronDown } from "lucide-react";

import { ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import type { StandardContents } from "@/lib/content/contents";
import { routes } from "@/lib/content/routes";
import { getPathProgress } from "@/lib/learning/progress";

/*
 * A standard's Contents, in AAOIFI's order. Each row links to the card
 * that teaches it and shows a check once that lesson is passed. The
 * checks are per student: ContentsWithProgress streams in inside
 * <Suspense>, with ContentsView (no checks) as the fallback.
 */

export async function ContentsWithProgress({ slug, contents }: { slug: string; contents: StandardContents }) {
  const progress = await getPathProgress(slug);
  const passed = new Set(progress.lessons.filter((l) => l.status === "passed").map((l) => l.position));
  return <ContentsView slug={slug} contents={contents} passed={passed} />;
}

export function ContentsView({
  slug,
  contents,
  passed = new Set(),
}: {
  slug: string;
  contents: StandardContents;
  passed?: Set<number>;
}) {
  if (contents.length === 0) return null;
  return (
    <PageSection id="contents" title="Contents">
      <div className="surface divide-y divide-border/70 overflow-hidden">
        {contents.map((group) => {
          const items = group.sections.flatMap((s) => s.items);
          const done = items.filter((e) => passed.has(e.lesson)).length;
          return (
            <details key={group.id} className="group/part">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug font-medium text-heading">{group.title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {items.length} {items.length === 1 ? "part" : "parts"}
                    {done ? ` · ${done} studied` : ""}
                  </span>
                </span>
                <ChevronDown
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open/part:rotate-180"
                />
              </summary>
              {group.sections.map((section, i) => (
                <div key={i} className="border-t border-border/70 bg-secondary/15">
                  {section.title ? (
                    <p className="px-4 pt-3 pb-1 text-sm font-semibold text-heading">
                      {section.number}. {section.title}
                    </p>
                  ) : null}
                  <ul className="divide-y divide-border/50">
                    {section.items.map((e) => (
                      <ListRow
                        key={`${e.lesson}-${e.card}-${e.label}`}
                        href={e.available ? `${routes.lesson(slug, e.lesson)}#${e.card}` : undefined}
                        title={<span className="font-normal">{e.label}</span>}
                        details={`${/^\d/.test(e.clause) ? `Clause ${e.clause}` : e.clause} · Lesson ${e.lesson}${
                          e.available ? "" : " · coming soon"
                        }`}
                        trailing={
                          passed.has(e.lesson) ? (
                            <CircleCheck aria-label="Lesson passed" className="size-5 text-valid" />
                          ) : null
                        }
                        className="pl-6"
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </details>
          );
        })}
      </div>
    </PageSection>
  );
}
