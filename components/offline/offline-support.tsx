"use client";

import { WifiOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { flushOfflineMinutes } from "@/lib/offline/activity-queue";
import { clearOfflineData, registerServiceWorker } from "@/lib/offline/sw-client";

/*
 * In the root layout: registers the service worker (offline reading,
 * public/sw.js), shows a calm bar while the device is offline, sends study
 * minutes counted offline once it is back, and forgets saved pages on the
 * log-in and sign-up pages (only signed-out visitors see those).
 */
export function OfflineSupport() {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const register = () => void registerServiceWorker();
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    const update = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) void flushOfflineMinutes();
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("load", register);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (pathname === "/login" || pathname === "/signup") void clearOfflineData();
  }, [pathname]);

  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-warning bg-warning-soft px-4 py-2 text-center text-sm text-warning-strong"
    >
      <WifiOff aria-hidden className="size-4 shrink-0" />
      {t("offline.banner")}
    </div>
  );
}
