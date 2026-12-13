import { Award, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState, Pill } from "@/components/admin/admin-ui";
import { CertificatesEnabledSwitch, RevokeCertificateButton } from "@/components/admin/certificate-controls";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/admin/format";
import { adminRoutes } from "@/lib/admin/routes";
import { adminCertificates, type AdminCertificate } from "@/lib/certificates/data";
import { certificatesEnabled } from "@/lib/certificates/issue";
import { certificateRoutes } from "@/lib/certificates/routes";
import { formatCertificateDate } from "@/lib/certificates/settings";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Certificates" };

export default function CertificatesAdminPage() {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Certificates />
      </Suspense>
    </PageShell>
  );
}

async function Certificates() {
  await requireAdmin();
  const header = (
    <AdminHeader
      back={{ href: adminRoutes.home, label: "Admin" }}
      title="Certificates"
      description="Issued to students who pass every standard test, while certificates are enabled. Changes are logged."
    />
  );
  if (!getSupabaseEnv()) return <>{header}<div className="mt-6"><AdminNotice>Supabase is not set up.</AdminNotice></div></>;

  const db = await createClient();
  let list: AdminCertificate[] = [];
  let failed = false;
  try {
    list = await adminCertificates(db);
  } catch (error) {
    console.error(error);
    failed = true;
  }
  const enabled = await certificatesEnabled(db);

  return (
    <>
      {header}
      {failed ? (
        <div className="mt-6">
          <AdminNotice tone="error">
            Certificates could not be read: run the migration 20261226000000_standard_tests.sql.
          </AdminNotice>
        </div>
      ) : null}
      <div className="surface mt-6 px-4 py-2 md:px-5">
        <CertificatesEnabledSwitch enabled={enabled} />
      </div>

      <PageSection id="issued" title={`Issued (${list.length})`}>
        {list.length === 0 ? (
          <EmptyState icon={<Award />}>No certificates yet.</EmptyState>
        ) : (
          <ul className="surface divide-y divide-border">
            {list.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-heading">
                    <span className="break-words">{c.name}</span>
                    {c.revokedAt ? <Pill tone="invalid">Revoked</Pill> : <Pill tone="valid">Valid</Pill>}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    <span className="font-mono">{c.id}</span>
                    {c.username ? ` · @${c.username}` : ""} · completed {formatCertificateDate(c.completedOn)}
                    {c.revokedAt ? ` · revoked ${formatDate(c.revokedAt)}` : ""}
                  </p>
                  {c.revokedReason ? (
                    <p className="mt-1 text-sm text-muted-foreground">Reason: {c.revokedReason}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={certificateRoutes.verify(c.id)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary hover:underline"
                  >
                    Public check
                    <ExternalLink aria-hidden className="size-3.5" />
                  </Link>
                  {c.revokedAt ? null : <RevokeCertificateButton id={c.id} name={c.name} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </PageSection>
    </>
  );
}
