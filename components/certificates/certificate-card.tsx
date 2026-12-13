import { BrandMark } from "@/components/brand-mark";
import { CERTIFICATE_STATEMENT, formatCertificateDate } from "@/lib/certificates/settings";

/**
 * The certificate on screen (the PDF has the same parts): name, course,
 * standards, completion date, id, and the statement that it is not an
 * AAOIFI qualification.
 */
export function CertificateCard({
  id,
  name,
  course,
  standards,
  completedOn,
}: {
  id: string;
  name: string;
  course: string;
  standards: string[];
  completedOn: string;
}) {
  return (
    <figure
      aria-label="Your certificate"
      className="surface relative overflow-hidden border-2 border-primary/60 p-5 md:p-8"
    >
      <div aria-hidden className="absolute inset-2 rounded-lg border border-gold/70" />
      <div className="relative">
        <div className="flex items-center gap-2">
          <BrandMark className="size-7" />
          <span className="font-serif text-lg font-semibold text-primary">StudyHub</span>
        </div>
        <p className="mt-3 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
          Certificate of completion
        </p>
        <div aria-hidden className="mt-3 h-1 w-16 rounded-full bg-gold" />
        <p className="mt-5 text-sm text-muted-foreground">This certifies that</p>
        <p className="mt-1 font-serif text-[1.75rem] leading-tight font-semibold break-words text-heading md:text-[2.25rem]">
          {name}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">has completed the</p>
        <p className="mt-1 font-semibold text-heading">{course}</p>
        <p className="mt-1 text-sm text-muted-foreground">Standards: {standards.join(", ")}</p>
        <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Date of completion</dt>
            <dd className="mt-0.5 font-semibold text-heading">{formatCertificateDate(completedOn)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Certificate ID</dt>
            <dd className="mt-0.5 font-mono font-semibold text-heading">{id}</dd>
          </div>
        </dl>
        <figcaption className="mt-6 border-t border-gold/60 pt-3 text-sm font-semibold text-primary">
          {CERTIFICATE_STATEMENT}
        </figcaption>
      </div>
    </figure>
  );
}
