"use client";

import { Lightbulb, X } from "lucide-react";
import { useEffect, useState } from "react";

const TIP_KEY = "studyhub:reading-tip";

/**
 * Shown once per device, the first time a lesson is opened: the reading
 * modes in the "Aa" menu, highlighting and tapping terms.
 */
export function ReadingTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads storage once, after hydration
      if (!localStorage.getItem(TIP_KEY)) setShow(true);
    } catch {
      // Storage blocked: skip the tip rather than show it every time.
    }
  }, []);
  if (!show) return null;
  const close = () => {
    try {
      localStorage.setItem(TIP_KEY, new Date().toISOString());
    } catch {
      // Nothing to remember.
    }
    setShow(false);
  };
  return (
    <aside aria-label="Reading tips" className="mb-6 flex animate-fade-in gap-3 rounded-xl border-l-4 border-gold bg-gold-soft/60 px-4 py-3" data-no-annotate="">
      <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-gold-strong" />
      <div className="min-w-0 flex-1 text-[0.9375rem] leading-relaxed">
        <p className="font-semibold text-gold-strong">Make the lesson yours</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>
            Read as <strong>Slides</strong>, a <strong>Book</strong> or one long <strong>Scroll</strong>: choose in the
            &ldquo;Aa&rdquo; menu at the top.
          </li>
          <li>Select any words to highlight them in gold, green or blue.</li>
          <li>Tap a dotted-underlined term to see its meaning.</li>
        </ul>
      </div>
      <button type="button" onClick={close} aria-label="Close tips" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-gold-soft">
        <X aria-hidden className="size-4" />
      </button>
    </aside>
  );
}
