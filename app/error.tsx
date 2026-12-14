"use client";

import { RefreshCw } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/ui/page";
import { isStaleBuildError, reloadForNewVersion } from "@/lib/offline/stale-build";

/**
 * Something on this page failed. If it is only that a new version of
 * StudyHub went live while the page was open, reload into it quietly.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  useEffect(() => {
    if (stale) reloadForNewVersion("answer");
    else console.error(error);
  }, [stale, error]);

  if (stale) return null;
  return (
    <PageShell width="narrow">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-muted-foreground">
        This page couldn&apos;t load. Check your connection and try again.
      </p>
      <Button size="lg" className="mt-6" onClick={() => reset()}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </PageShell>
  );
}
