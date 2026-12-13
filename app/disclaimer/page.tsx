import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL, DISCLAIMER } from "@/lib/legal";

export const metadata: Metadata = { title: "Disclaimer" };

export default function DisclaimerPage() {
  return (
    <LegalPage title="Disclaimer">
      <p className="rounded-xl border border-gold bg-gold-soft p-5 text-foreground">{DISCLAIMER}</p>
      <p>
        Always check important points against the official AAOIFI Shari&apos;ah
        Standards. If you find a mistake, please tell us at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>
        See also our <Link href="/privacy">Privacy</Link> and{" "}
        <Link href="/terms">Terms</Link> pages.
      </p>
    </LegalPage>
  );
}
