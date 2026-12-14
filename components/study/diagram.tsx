import { ArrowDown, ArrowRight } from "lucide-react";
import { Fragment } from "react";

import type { DiagramData } from "@/lib/content/diagram";
import { cn } from "@/lib/utils";

const COLUMN_TONES = {
  valid: "border-valid bg-valid-soft/60 [&_h4]:text-valid-strong",
  invalid: "border-invalid bg-invalid-soft/60 [&_h4]:text-invalid-strong",
  info: "border-info bg-info-soft/60 [&_h4]:text-info-strong",
  gold: "border-gold bg-gold-soft/60 [&_h4]:text-gold-strong",
} as const;

/** A lesson diagram (```diagram block), drawn with theme colours. */
export function Diagram({ data }: { data: DiagramData | null }) {
  if (!data) {
    return (
      <p className="my-6 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        This diagram could not be loaded.
      </p>
    );
  }
  return (
    <figure className="my-8">
      {data.title ? <p className="mb-3 text-sm font-semibold tracking-wide text-primary uppercase">{data.title}</p> : null}
      {data.kind === "flow" ? (
        <ol className="flex flex-col items-stretch gap-2 md:flex-row md:items-stretch">
          {data.steps.map((s, i) => (
            <Fragment key={i}>
              {i > 0 ? (
                <li aria-hidden className="flex shrink-0 items-center justify-center text-primary">
                  <ArrowDown className="size-5 md:hidden" />
                  <ArrowRight className="hidden size-5 md:block" />
                </li>
              ) : null}
              <li className="surface flex-1 px-4 py-3 md:min-w-0">
                <span className="flex items-baseline gap-2">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span className="font-semibold text-heading">{s.label}</span>
                </span>
                {s.note ? <span className="mt-1 block text-[0.875em] leading-snug text-muted-foreground">{s.note}</span> : null}
              </li>
            </Fragment>
          ))}
        </ol>
      ) : (
        <div className={cn("grid gap-3", data.columns.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2")}>
          {data.columns.map((c, i) => (
            <div key={i} className={cn("rounded-xl border-l-4 px-4 py-3", COLUMN_TONES[c.tone])}>
              <h4 className="font-sans text-base font-semibold">{c.title}</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.9375em] leading-snug">
                {c.items.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {data.caption ? <figcaption className="mt-3 text-sm text-muted-foreground">{data.caption}</figcaption> : null}
    </figure>
  );
}
