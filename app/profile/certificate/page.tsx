import { Award, CheckCircle2, Circle } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CertificateActions } from "@/components/certificates/certificate-actions";
import { CertificateCard } from "@/components/certificates/certificate-card";
import { ClaimCertificateButton } from "@/components/certificates/claim-button";
import { Notice } from "@/components/learning/notice";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getMyCertificate } from "@/lib/certificates/data";
import { certificatesEnabled } from "@/lib/certificates/issue";
import { certificateRoutes } from "@/lib/certificates/routes";
import { CERTIFICATE_STATEMENT } from "@/lib/certificates/settings";
import { getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { readStandardAccess } from "@/lib/learning/standard-access";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { CelebrateOnce } from "@/components/celebrate/celebrate-once";

export const metadata: Metadata = { title: "Certificate" };

export default function CertificatePage() {
  return (
    <ProfileSubPage title="Certificate" description="For completing every standard in StudyHub.">
      <Certificate />
    </ProfileSubPage>
  );
}

async function Certificate() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!getSupabaseEnv()) return <Notice tone="warning">Supabase is not set up yet.</Notice>;

  const db = await createClient();
  const certificate = await getMyCertificate(db, user.id);

  if (certificate?.revokedAt) {
    return (
      <Notice tone="warning" title="This certificate was withdrawn">
        Certificate {certificate.id} is no longer valid. If you think this is a mistake, contact us from
        Profile → Contact us.
      </Notice>
    );
  }

  if (certificate) {
    return (
      <div className="grid gap-6">
        <CelebrateOnce id={`certificate:${certificate.id}`} title="Your certificate is ready" line="Every standard, completed. MashaAllah." />
        <CertificateCard
          id={certificate.id}
          name={certificate.name}
          course={certificate.course}
          standards={certificate.standards.map((slug) => getStandards().find((s) => s.slug === slug)?.label ?? slug)}
          completedOn={certificate.completedOn}
        />
        <CertificateActions pdfHref={certificateRoutes.pdf} verifyPath={certificateRoutes.verify(certificate.id)} />
        <p className="text-sm text-muted-foreground">
          Anyone with the link can check that the certificate is valid. They see only your name and the
          date.
        </p>
      </div>
    );
  }

  // Not earned yet: every standard's test, and whether certificates are on.
  const [access, enabled] = await Promise.all([readStandardAccess(db, user.id), certificatesEnabled(db)]);
  const standards = getStandards();
  const done = standards.filter((s) => access.completions.has(s.slug)).length;
  const allDone = standards.length > 0 && done === standards.length;

  return (
    <div className="grid gap-6">
      <section className="surface p-4 md:p-5">
        <div className="flex items-start gap-3">
          <Award aria-hidden className="mt-0.5 size-6 shrink-0 text-gold-strong" />
          <div>
            <h2 className="text-lg font-semibold">
              {allDone ? "You have completed every standard" : `${done} of ${standards.length} standards completed`}
            </h2>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">
              {!enabled
                ? "Certificates aren't being issued yet. Keep going: once they are, you can get yours here."
                : allDone
                  ? "Your certificate is ready to issue."
                  : "Pass the standard test of every standard to earn your certificate."}
            </p>
          </div>
        </div>
        {enabled && allDone ? (
          <div className="mt-5">
            <ClaimCertificateButton />
          </div>
        ) : null}
        <p className="mt-4 text-sm text-muted-foreground">{CERTIFICATE_STATEMENT}</p>
      </section>

      <PageSection id="standard-tests" title="Standard tests" className="mt-0">
        <ListGroup>
          {standards.map((s) => {
            const completion = access.completions.get(s.slug);
            return (
              <ListRow
                key={s.slug}
                href={routes.standard(s.slug)}
                icon={completion ? <CheckCircle2 /> : <Circle />}
                tone={completion ? "valid" : "muted"}
                title={`${s.label}: ${s.title}`}
                details={completion ? `Completed · best ${Math.round(completion.bestScore * 100)}%` : "Not completed yet"}
              />
            );
          })}
        </ListGroup>
      </PageSection>
    </div>
  );
}
