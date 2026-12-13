"use client";

import { Award } from "lucide-react";
import { useActionState } from "react";

import { claimCertificate } from "@/app/profile/certificate/actions";
import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";

/** For students who completed every standard before certificates were turned on. */
export function ClaimCertificateButton() {
  const [state, action, pending] = useActionState(claimCertificate, undefined);
  return (
    <form action={action} className="grid gap-3">
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        <Award aria-hidden />
        {pending ? "Preparing…" : "Get my certificate"}
      </Button>
      {state?.message ? (
        <Notice tone="warning">
          {state.message}
        </Notice>
      ) : null}
    </form>
  );
}
