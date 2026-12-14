"use client";

import { useRouter } from "next/navigation";

import { GuidePlayer } from "./guide-player";
import { GUIDE_SLIDES } from "./guide-slides";

/** /guide: the tour, then back to where the student came from (or Home). */
export function GuideView() {
  const router = useRouter();
  return (
    <GuidePlayer
      slides={GUIDE_SLIDES}
      doneLabel="Done"
      onDone={() => (window.history.length > 1 ? router.back() : router.push("/"))}
    />
  );
}
