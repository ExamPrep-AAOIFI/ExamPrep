import { ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/ui/page";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = { title: "Account suspended" };

/** Shown after a suspended account is signed out. */
export default function SuspendedPage() {
  return (
    <PageShell width="narrow">
      <div className="surface mx-auto max-w-md p-6 text-center md:p-8">
        <span
          aria-hidden
          className="mx-auto grid size-12 place-items-center rounded-full bg-muted text-muted-foreground"
        >
          <ShieldAlert className="size-6" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Your account is suspended</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Your account is suspended. Contact{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium break-all text-primary underline underline-offset-4"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
        <Button asChild variant="outline" className="mt-6 w-full">
          <Link href="/">Back to the home page</Link>
        </Button>
      </div>
    </PageShell>
  );
}
