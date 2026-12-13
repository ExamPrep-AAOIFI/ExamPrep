"use client";

import { useRef, useState, useTransition } from "react";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * A profile setting saved by a Server Function. The chosen value shows at
 * once and stays after the save succeeds, even if the page data that comes
 * back is older (a cached render); it goes back only if the save fails,
 * with the error. A new value from the server (another device) still wins.
 */
export function useSavedValue<T>(serverValue: T, save: (value: T) => Promise<string | null>) {
  const [value, setValue] = useState(serverValue);
  const [lastServerValue, setLastServerValue] = useState(serverValue);
  if (!Object.is(serverValue, lastServerValue)) {
    setLastServerValue(serverValue);
    setValue(serverValue);
  }
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);

  function change(next: T) {
    const before = value;
    const id = ++latest.current;
    setValue(next);
    setError(null);
    setStatus("saving");
    startTransition(async () => {
      let problem: string | null;
      try {
        problem = await save(next);
      } catch {
        problem = "Could not save. Check your connection and try again.";
      }
      if (id !== latest.current) return; // a newer choice is on its way
      if (problem) {
        setValue(before);
        setError(problem);
        setStatus("error");
      } else {
        setStatus("saved");
      }
    });
  }

  return { value, change, status, error, pending };
}

/** "Saving…" / "Saved" next to a setting, read out politely. */
export function SaveStatusText({ status, className }: { status: SaveStatus; className?: string }) {
  return (
    <span role="status" aria-live="polite" className={className}>
      {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
    </span>
  );
}
