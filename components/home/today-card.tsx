import { Flame } from "lucide-react";
import Link from "next/link";

import { Ring } from "./ring";

/*
 * Home → Today (CPSS mode): three rings, each with its numbers written out
 * and a link: minutes against the daily goal, today's reviews (done
 * against done + due) and lessons passed. The streak sits on top.
 */
export function TodayCard({
  minutes,
  goal,
  streak,
  reviewsDue,
  reviewsDone,
  lessonsPassed,
  lessonsTotal,
  reviewHref,
  progressHref,
  lessonsHref,
}: {
  minutes: number;
  goal: number;
  streak: number;
  /** Null when the review schedule can't be read. */
  reviewsDue: number | null;
  reviewsDone: number | null;
  lessonsPassed: number | null;
  lessonsTotal: number | null;
  reviewHref: string;
  progressHref: string;
  lessonsHref: string;
}) {
  const met = minutes >= goal;
  const due = reviewsDue ?? 0;
  const done = reviewsDone ?? 0;
  const reviewShare = due + done > 0 ? done / (due + done) : reviewsDue === 0 ? 1 : 0;

  const items = [
    {
      key: "goal",
      href: progressHref,
      ring: <Ring value={minutes / goal} tone="primary">{ringValue(minutes, "min")}</Ring>,
      label: met ? "Goal met" : "Daily goal",
      stat: `${minutes} of ${goal} min`,
    },
    {
      key: "review",
      href: reviewHref,
      ring: <Ring value={reviewShare} tone="gold">{ringValue(reviewsDue ?? "–", "due")}</Ring>,
      label: "Reviews",
      stat: reviewsDue === null ? "Can't load" : `${done} done · ${due} due`,
    },
    {
      key: "lessons",
      href: lessonsHref,
      ring: (
        <Ring value={lessonsTotal ? (lessonsPassed ?? 0) / lessonsTotal : 0} tone="heading">
          {ringValue(lessonsPassed ?? "–", "passed")}
        </Ring>
      ),
      label: "Lessons",
      stat: lessonsTotal === null ? "Can't load" : `${lessonsPassed ?? 0} of ${lessonsTotal}`,
    },
  ];

  return (
    <div className="surface p-4 md:p-5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-heading">{met ? "Today's goal is met" : "Today"}</span>
        <Link
          href={progressHref}
          className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-muted-foreground hover:text-foreground"
        >
          <Flame aria-hidden className="size-4 text-gold" />
          <span className="tabular-nums">
            {streak}-day streak
          </span>
        </Link>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Today">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="flex h-full flex-col items-center rounded-2xl px-1 py-3 text-center transition-colors hover:bg-secondary/50"
            >
              {item.ring}
              <span className="mt-2.5 block text-sm font-medium text-heading">{item.label}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums sm:text-sm">{item.stat}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ringValue(value: React.ReactNode, unit: string) {
  return (
    <>
      <span className="block font-serif text-[1.375rem] leading-none text-heading tabular-nums">{value}</span>
      <span className="mt-0.5 block text-[0.625rem] font-medium tracking-wide text-muted-foreground uppercase">{unit}</span>
    </>
  );
}
