"use client";

import { useEffect, useState } from "react";

/**
 * The id of the section heading the reader is currently in: the last
 * heading whose top has scrolled above a line about 30% down the screen.
 */
export function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | undefined>(undefined);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = Math.min(window.innerHeight * 0.3, 260);
      let current: string | undefined;
      for (const id of ids) {
        const el = document.getElementById(id);
        // Skip headings on hidden cards (card mode shows one card at a time).
        if (!el || el.offsetParent === null) continue;
        if (el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current ?? ids[0]);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ids]);

  return active;
}
