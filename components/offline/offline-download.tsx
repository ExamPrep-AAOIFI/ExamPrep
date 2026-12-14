"use client";

import { CloudDownload, CircleCheck, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { askWorker, offlineSupported, registerServiceWorker } from "@/lib/offline/sw-client";

/**
 * "Download for offline" on a standard's page: saves the standard's pages
 * (its lessons with their Key points and Terms tabs, the key points and the
 * terms) on this device only, through the service worker. Locked lessons are
 * saved as the visitor sees them (title and how to unlock).
 */
export function OfflineDownload({ paths }: { paths: string[] }) {
  const [supported, setSupported] = useState(true);
  const [saved, setSaved] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    const reply = await askWorker({ type: "status", paths });
    setSaved(Array.isArray(reply?.saved) ? reply.saved.length : 0);
  }, [paths]);

  useEffect(() => {
    if (!offlineSupported()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the browser once, after hydration
      setSupported(false);
      return;
    }
    void registerServiceWorker().then(() => refresh());
  }, [refresh]);

  async function download() {
    setFailed(false);
    setProgress({ done: 0, total: paths.length });
    const reply = await askWorker({ type: "save", paths }, (r) => {
      if (r.type === "progress") setProgress({ done: r.done ?? 0, total: r.total ?? paths.length });
    });
    setProgress(null);
    if (!reply || (reply.failed ?? 0) > 0) setFailed(true);
    await refresh();
  }

  async function remove() {
    await askWorker({ type: "remove", paths });
    await refresh();
  }

  if (!supported) {
    return <p className="text-sm text-muted-foreground">{t("offline.unsupported")}</p>;
  }

  const complete = saved !== null && saved >= paths.length;
  return (
    <div className="surface flex flex-wrap items-center gap-3 p-4 md:p-5">
      {complete ? (
        <CircleCheck aria-hidden className="size-6 shrink-0 text-valid" />
      ) : (
        <CloudDownload aria-hidden className="size-6 shrink-0 text-primary" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium text-heading">{complete ? t("offline.saved") : t("offline.download")}</p>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {progress
            ? t("offline.downloading", { done: progress.done, total: progress.total })
            : complete
              ? t("offline.savedDetail", { count: paths.length })
              : failed
                ? t("offline.failed")
                : t("offline.savedDetail", { count: paths.length })}
        </p>
      </div>
      {progress ? null : complete ? (
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void download()}>
            <RefreshCw aria-hidden />
            {t("offline.update")}
          </Button>
          <Button variant="ghost" onClick={() => void remove()} className="text-muted-foreground">
            <Trash2 aria-hidden />
            {t("offline.remove")}
          </Button>
        </div>
      ) : (
        <Button onClick={() => void download()} disabled={saved === null}>
          <CloudDownload aria-hidden />
          {t("offline.download")}
        </Button>
      )}
    </div>
  );
}
