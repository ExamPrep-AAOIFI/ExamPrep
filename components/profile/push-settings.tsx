"use client";

import { Bell, BellOff, Share, SquarePlus } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { removePushSubscription, savePushSubscription, setPushSwitch } from "@/app/profile/actions";
import { SaveStatusText, useSavedValue } from "@/components/profile/use-saved-value";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PUSH_SWITCHES, type PushPrefs, type PushSwitchKey } from "@/lib/push/settings";
import { registerServiceWorker, SW_URL } from "@/lib/offline/sw-client";

type DeviceState =
  | "checking"
  | "unconfigured"
  | "unsupported"
  | "ios-install"
  | "denied"
  | "off"
  | "on";

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const raw = atob((b64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function isInstalled() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/**
 * Profile → Notifications. Asks the browser for permission only after the
 * student taps "Turn on notifications" (never on page load). On iPhone,
 * push works only once StudyHub is on the home screen, so we explain that
 * first. The switches choose what is pushed; the bell always lists it all.
 */
export function PushSettings({ prefs, publicKey }: { prefs: PushPrefs; publicKey: string | null }) {
  const [device, setDevice] = useState<DeviceState>("checking");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: DeviceState;
      if (!publicKey) next = "unconfigured";
      else if (isIos() && !isInstalled()) next = "ios-install";
      else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else next = (await currentSubscription().catch(() => null)) ? "on" : "off";
      if (!cancelled) setDevice(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  function turnOn() {
    if (!publicKey) return;
    setError(null);
    start(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setDevice(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = (await registerServiceWorker()) ?? (await navigator.serviceWorker.register(SW_URL, { scope: "/" }));
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
        const json = sub.toJSON();
        const problem = await savePushSubscription({
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
          userAgent: navigator.userAgent,
        });
        if (problem) {
          setError(problem);
          await sub.unsubscribe().catch(() => undefined);
          return;
        }
        setDevice("on");
      } catch {
        setError("This browser couldn't turn on notifications. Please try again.");
      }
    });
  }

  function turnOff() {
    setError(null);
    start(async () => {
      const sub = await currentSubscription().catch(() => null);
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe().catch(() => undefined);
      }
      setDevice("off");
    });
  }

  return (
    <div className="grid gap-6">
      <section aria-labelledby="device-heading" className="surface p-4 md:p-5">
        <h2 id="device-heading" className="font-sans text-[0.9375rem] font-semibold text-heading">
          On this device
        </h2>
        <div className="mt-2 text-[0.9375rem] leading-relaxed">
          {device === "checking" ? <p className="text-muted-foreground">Checking…</p> : null}
          {device === "unconfigured" ? (
            <p className="text-muted-foreground">Push notifications are not set up on this site yet. You&apos;ll still see everything in the bell.</p>
          ) : null}
          {device === "unsupported" ? (
            <p className="text-muted-foreground">This browser can&apos;t show notifications. You&apos;ll still see everything in the bell.</p>
          ) : null}
          {device === "ios-install" ? (
            <div className="grid gap-2">
              <p>On iPhone and iPad, notifications work only once StudyHub is on your home screen:</p>
              <ol className="grid gap-1.5 pl-1">
                <li className="flex items-center gap-2">
                  <Share aria-hidden className="size-4 shrink-0 text-primary" />
                  1. In Safari, tap Share.
                </li>
                <li className="flex items-center gap-2">
                  <SquarePlus aria-hidden className="size-4 shrink-0 text-primary" />
                  2. Choose Add to Home Screen.
                </li>
                <li className="flex items-center gap-2">
                  <Bell aria-hidden className="size-4 shrink-0 text-primary" />
                  3. Open StudyHub from the home screen and come back here.
                </li>
              </ol>
            </div>
          ) : null}
          {device === "denied" ? (
            <p className="text-muted-foreground">
              Notifications are blocked for StudyHub in this browser. To allow them, open the site settings (the icon next to the
              address) and allow notifications, then come back here.
            </p>
          ) : null}
          {device === "off" ? (
            <div className="grid gap-3">
              <p className="text-muted-foreground">Get invites and reminders on this device, even when StudyHub is closed.</p>
              <div>
                <Button size="lg" onClick={turnOn} disabled={pending}>
                  <Bell aria-hidden />
                  {pending ? "Turning on…" : "Turn on notifications"}
                </Button>
              </div>
            </div>
          ) : null}
          {device === "on" ? (
            <div className="grid gap-3">
              <p className="text-valid-strong">Notifications are on for this device.</p>
              <div>
                <Button size="lg" variant="outline" onClick={turnOff} disabled={pending}>
                  <BellOff aria-hidden />
                  Turn off on this device
                </Button>
              </div>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="mt-3 text-sm text-invalid-strong">
              {error}
            </p>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="kinds-heading">
        <h2 id="kinds-heading" className="px-1 font-sans text-sm font-semibold text-heading">
          What to send
        </h2>
        <ul className="surface mt-3 divide-y divide-border">
          {PUSH_SWITCHES.map((s) => (
            <PushSwitchRow key={s.key} id={s.key} label={s.label} detail={s.detail} on={prefs[s.key]} />
          ))}
        </ul>
        <p className="mt-3 px-1 text-sm text-muted-foreground">
          These choose what reaches your devices. Everything still appears in the bell.
        </p>
      </section>
    </div>
  );
}

function PushSwitchRow({ id, label, detail, on }: { id: PushSwitchKey; label: string; detail: string; on: boolean }) {
  const { value, change, status, error } = useSavedValue<boolean>(on, (next) => setPushSwitch(id, next));
  return (
    <li className="flex min-h-16 items-center gap-4 px-4 py-3">
      <label htmlFor={`push-${id}`} className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-medium">{label}</span>
        <span className="block text-sm text-muted-foreground">
          {detail}
          <SaveStatusText status={status} className="ml-2" />
        </span>
        {error ? (
          <span role="alert" className="block text-sm text-invalid-strong">
            {error}
          </span>
        ) : null}
      </label>
      <Switch id={`push-${id}`} checked={value} onCheckedChange={change} />
    </li>
  );
}
