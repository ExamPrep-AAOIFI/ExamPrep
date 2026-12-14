"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { issueCertificateIfEligible } from "@/lib/certificates/issue";
import { certificateRoutes } from "@/lib/certificates/routes";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export type ClaimState = { message: string } | undefined;

/** Issues the certificate for a student who completed every standard (checked again on the server). */
export async function claimCertificate(): Promise<ClaimState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { message: MISSING_SECRET_MESSAGE };
  let id: string | null = null;
  try {
    id = await issueCertificateIfEligible(db, user.id);
  } catch (error) {
    console.error("[certificates] claim failed", error);
  }
  if (!id) return { message: "Your certificate could not be issued. Please try again later." };
  revalidatePath(certificateRoutes.mine);
  revalidatePath("/profile", "layout");
  refresh();
  return undefined;
}
