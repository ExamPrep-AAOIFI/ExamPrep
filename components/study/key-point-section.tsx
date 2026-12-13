import { ReportButton } from "@/components/report/report-button";

import { ClauseText } from "./clause-text";

/** One key-points section: number, title, the points, and Report. */
export function KeyPointSectionCard({
  slug,
  number,
  title,
  points,
  preview = false,
}: {
  slug: string;
  number: number;
  title: string;
  points: string[];
  /** The admin editor's preview: no Report button. */
  preview?: boolean;
}) {
  const id = `kp-${number}`;
  return (
    <section aria-labelledby={id} className="surface mb-4 break-inside-avoid p-4 md:p-5">
      <div className="flex items-start gap-2">
        <h2
          id={id}
          className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1 pt-1.5 text-[1.1875rem] leading-snug font-semibold"
        >
          <span aria-hidden className="font-sans text-sm font-semibold text-muted-foreground tabular-nums">
            {String(number).padStart(2, "0")}
          </span>
          <span className="min-w-0">
            <ClauseText text={title} />
          </span>
        </h2>
        {preview ? null : <ReportButton
          compact
          className="-mt-1 -mr-2 shrink-0"
          where={`Key points: ${title}`}
          location={{ kind: "keyPoint", standard: slug, keyPoint: title }}
        />}
      </div>
      <ul className="mt-3 space-y-2.5">
        {points.map((point) => (
          <li key={point} className="relative pl-5 text-base leading-relaxed md:text-[1.0625rem]">
            <span aria-hidden className="absolute top-[0.7em] left-0.5 size-1.5 rounded-full bg-primary/50" />
            <ClauseText text={point} />
          </li>
        ))}
      </ul>
    </section>
  );
}
