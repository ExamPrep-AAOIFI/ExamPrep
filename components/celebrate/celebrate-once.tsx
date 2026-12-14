"use client";

import { useEffect, useState } from "react";

import { Celebration } from "./celebration";

/**
 * Plays the full-screen celebration once per achievement on this device
 * (`id`, remembered in localStorage), for the big moments only.
 */
export function CelebrateOnce({ id, title, line }: { id: string; title: string; line?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const key = `studyhub:celebrated:${id}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, new Date().toISOString());
    } catch {
      return; // Storage blocked: skip rather than repeat it on every visit.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads storage once, after hydration
    setShow(true);
  }, [id]);
  if (!show) return null;
  return <Celebration title={title} line={line} onDone={() => setShow(false)} />;
}
