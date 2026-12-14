/*
 * The app's side of the service worker (public/sw.js): registration and the
 * messages behind "Download for offline". Browser only.
 *
 * The worker is registered as /sw.js?v=<build id>, so each new build installs
 * a fresh worker, which refreshes the pages saved on the device.
 */

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
export const SW_URL = `/sw.js?v=${encodeURIComponent(BUILD)}`;

export function offlineSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "caches" in window;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!offlineSupported()) return null;
  try {
    return await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  } catch {
    return null;
  }
}

type Reply = { type: string; done?: number; total?: number; failed?: number; saved?: string[] | number };

/** Sends a message to the active worker; `onReply` sees every reply, the promise the last. */
export async function askWorker(
  message: { type: "save" | "remove" | "status" | "clear"; paths?: string[] },
  onReply?: (reply: Reply) => void,
): Promise<Reply | null> {
  if (!offlineSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  const worker = reg.active;
  if (!worker) return null;
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent<Reply>) => {
      onReply?.(event.data);
      if (event.data.type !== "progress") resolve(event.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
}

/** Forgets every page saved on this device (sign-out, or another account). */
export async function clearOfflineData(): Promise<void> {
  if (!offlineSupported()) return;
  try {
    await caches.delete("studyhub-pages-v1");
  } catch {
    // Storage blocked: nothing was saved anyway.
  }
}
