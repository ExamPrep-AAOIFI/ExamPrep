import { BadgeCheck, ShieldX } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { BrandMark } from "@/components/brand-mark";
import { Notice } from "@/components/learning/notice";
import { PageShell } from "@/components/ui/page";
import { verifyCertificate } from "@/lib/certificates/data";
import { CERTIFICATE_STATEMENT, formatCertificateDate } from "@/lib/certificates/settings";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Check a certificate",
  robots: { index: false },
};

type Props = PageProps<"/certificates/[id]">;

/*
 * Public certificate check: valid or not, the name and the date. Nothing
 * else (no email, username, scores or profile link). Anyone may open it.
 */
export default function VerifyCertificatePage({ params }: Props) {
  return (
    <PageShell width="narrow">
      <div className="flex items-center gap-2">
        <BrandMark className="size-7" />
        <span className="font-serif text-lg font-semibold text-primary">StudyHub</span>
      </div>
      <h1 className="mt-4 text-[1.75rem] leading-tight font-semibold tracking-tight">Certificate check</h1>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted-foreground" role="status">Checking…</p>}>
          <Result params={params} />
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">{CERTIFICATE_STATEMENT}</p>
    </PageShell>
  );
}

async function Result({ params }: Pick<Props, "params">) {
  await connection();
  const { id } = await params;
  if (!getSupabaseEnv()) return <Notice tone="warning">Supabase is not set up yet.</Notice>;

  let result;
  try {
    result = await verifyCertificate(await createClient(), decodeURIComponent(id));
  } catch {
    return (
      <Notice tone="warning" title="The certificate could not be checked">
        Please try again in a moment.
      </Notice>
    );
  }

  const valid = result.found && result.valid;
  return (
    <section
      aria-live="polite"
      className={cn(
        "rounded-xl border p-5 shadow-soft md:p-6",
        valid ? "border-valid bg-valid-soft" : "border-invalid bg-invalid-soft",
      )}
    >
      <p className={cn("flex items-center gap-2 text-lg font-semibold", valid ? "text-valid-strong" : "text-invalid-strong")}>
        {valid ? <BadgeCheck aria-hidden className="size-6" /> : <ShieldX aria-hidden className="size-6" />}
        {valid ? "Valid certificate" : "Not a valid certificate"}
      </p>
      {result.found ? (
        <dl className="mt-4 grid gap-3 text-[0.9375rem]">
          <div>
            <dt className="text-muted-foreground">Name</dt>
            <dd className="font-semibold text-heading">{result.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Date of completion</dt>
            <dd className="font-semibold text-heading">{formatCertificateDate(result.completedOn)}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-2 text-invalid-strong">No certificate has this ID. Check that it was typed correctly.</p>
      )}
      {result.found && !result.valid ? (
        <p className="mt-3 text-invalid-strong">This certificate was withdrawn and is no longer valid.</p>
      ) : null}
    </section>
  );
}
