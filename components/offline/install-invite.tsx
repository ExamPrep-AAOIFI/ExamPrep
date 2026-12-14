"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { t } from "@/lib/i18n";
import { isHeld } from "@/lib/focus-routes";

/*
 * "Install StudyHub": shown at most twice per device, never once installed
 * and never during a quiz, exam or challenge:
 *   1. on the first visit, a few seconds after the page settles;
 *   2. once more, if that was dismissed, after the student finishes their
 *      first lesson (the "studyhub:lesson-finished" event from CardDeck).
 * Android and desktop Chrome get the browser's own install prompt; iPhone and
 * iPad get the Safari steps; other browsers a one-line hint.
 */

const STATE_KEY = "studyhub:install";
const FIRST_DELAY_MS = 4000;
export const LESSON_FINISHED_EVENT = "studyhub:lesson-finished";

type State = { first?: string; second?: string };
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function readState(): State {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY) ?? "{}") as State;
  } catch {
    return { first: "blocked", second: "blocked" };
  }
}

function saveState(state: State) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: it may show again, which is harmless.
  }
}

function isInstalled(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export function InstallInvite() {
  const pathname = usePathname();
  const [open, setOpen] = useState<null | "first" | "second">(null);
  const prompt = useRef<InstallPromptEvent | null>(null);
  const [canPrompt, setCanPrompt] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isInstalled()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device once, after hydration
    setIos(isIos());
    const onPrompt = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallPromptEvent;
      setCanPrompt(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const state = readState();
    let timer: number | undefined;
    if (!state.first) {
      timer = window.setTimeout(() => {
        if (!isHeld(window.location.pathname) && !isInstalled()) {
          saveState({ ...readState(), first: new Date().toISOString() });
          setOpen("first");
        }
      }, FIRST_DELAY_MS);
    }
    const onLesson = () => {
      const now = readState();
      if (now.first && !now.second && !isInstalled()) {
        saveState({ ...now, second: new Date().toISOString() });
        setOpen("second");
      }
    };
    window.addEventListener(LESSON_FINISHED_EVENT, onLesson);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener(LESSON_FINISHED_EVENT, onLesson);
    };
  }, []);

  // Step aside if a quiz or challenge opens while it is up.
  useEffect(() => {
    if (open && isHeld(pathname)) setOpen(null); // eslint-disable-line react-hooks/set-state-in-effect
  }, [open, pathname]);

  if (!open) return null;

  async function install() {
    const event = prompt.current;
    if (!event) return;
    await event.prompt();
    await event.userChoice.catch(() => undefined);
    prompt.current = null;
    setCanPrompt(false);
    setOpen(null);
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3 [bottom:calc(max(var(--bottom-bar-height),env(safe-area-inset-bottom))+0.75rem)]">
      <section
        role="dialog"
        aria-labelledby="install-title"
        className="surface pointer-events-auto w-full max-w-md animate-fade-in p-4 md:p-5"
      >
        <div className="flex items-start gap-3">
          <BrandMark className="size-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="install-title" className="text-lg font-semibold">
              {t("install.title")}
            </h2>
            <p className="mt-1 text-[0.9375rem] text-muted-foreground">
              {open === "second" ? t("install.afterLesson") : t("install.body")}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("install.notNow")}
            onClick={() => setOpen(null)}
            className="-mt-1 -mr-1 text-muted-foreground"
          >
            <X aria-hidden />
          </Button>
        </div>

        {canPrompt ? (
          <div className="mt-4 flex gap-2">
            <Button size="lg" onClick={() => void install()} className="flex-1">
              <Download aria-hidden />
              {t("install.install")}
            </Button>
            <Button size="lg" variant="outline" onClick={() => setOpen(null)}>
              {t("install.notNow")}
            </Button>
          </div>
        ) : ios ? (
          <ol className="mt-4 space-y-2.5 text-[0.9375rem]">
            <li className="flex items-center gap-3">
              <Share aria-hidden className="size-5 shrink-0 text-primary" />
              {t("install.iosStep1")}
            </li>
            <li className="flex items-center gap-3">
              <SquarePlus aria-hidden className="size-5 shrink-0 text-primary" />
              {t("install.iosStep2")}
            </li>
            <li className="flex items-center gap-3">
              <Download aria-hidden className="size-5 shrink-0 text-primary" />
              {t("install.iosStep3")}
            </li>
          </ol>
        ) : (
          <p className="mt-4 text-[0.9375rem]">{t("install.otherSteps")}</p>
        )}
      </section>
    </div>
  );
}
