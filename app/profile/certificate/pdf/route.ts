import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/profile";
import { getMyCertificate } from "@/lib/certificates/data";
import { certificatePdf } from "@/lib/certificates/pdf";
import { certificateRoutes } from "@/lib/certificates/routes";
import { getStandards } from "@/lib/content/load";
import { createClient } from "@/lib/supabase/server";

/** The signed-in student's own certificate as a PDF (read through row-level security). */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  const db = await createClient();
  const certificate = await getMyCertificate(db, user.id);
  if (!certificate) return NextResponse.json({ error: "No certificate yet." }, { status: 404 });
  if (certificate.revokedAt) return NextResponse.json({ error: "This certificate was withdrawn." }, { status: 410 });

  const labels = certificate.standards.map((slug) => getStandards().find((s) => s.slug === slug)?.label ?? slug);
  const verifyUrl = new URL(certificateRoutes.verify(certificate.id), request.url).toString();
  const pdf = certificatePdf({
    id: certificate.id,
    name: certificate.name,
    fallbackName: user.username ? `@${user.username}` : "StudyHub student",
    course: certificate.course,
    standards: labels,
    completedOn: certificate.completedOn,
    verifyUrl,
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="studyhub-certificate-${certificate.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
