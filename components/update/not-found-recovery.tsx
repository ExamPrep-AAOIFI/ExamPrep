"use client";

import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { reloadForNewVersion } from "@/lib/offline/stale-build";

const CURRENT_BUILD = process.env.NEXT_PUBLIC_BUILD_ID;
/** One automatic reload per new build, so a real missing page never loops. */
const RELOADED_KEY = "studyhub:not-found-reload";

/**
 * On the "page not found" screen: if the server now runs a newer build than
 * this tab, the 404 most likely came from the version change (an old page
 * asking the new server), so reload into the new version once.
 */
export function NotFoundRecovery() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!CURRENT_BUILD || !navigator.onLine) return;
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { buildId } = (await res.json()) as { buildId?: string | null };
        if (!buildId || buildId === CURRENT_BUILD) return;
        let done: string | null = null;
        try {
          done = sessionStorage.getItem(RELOADED_KEY);
        } catch {
          // Storage blocked: reload anyway; the new build won't come back here for this reason.
        }
        if (done === buildId) return;
        try {
          sessionStorage.setItem(RELOADED_KEY, buildId);
        } catch {
          // See above.
        }
        reloadForNewVersion("update");
      } catch {
        // Offline or a deploy in progress: show the page as it is.
      }
    })().finally(() => {
      if (active) setChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!checking) return null;
  return (
    <p role="status" className="mt-3 text-sm text-muted-foreground">
      {t("notFound.checking")}
    </p>
  );
}
