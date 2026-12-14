import { Ring } from "./ring";

/** Home in normal mode: one ring for reading this week (days with any reading, of 7). */
export function ReadingWeekCard({ days, minutes }: { days: number; minutes: number }) {
  return (
    <section aria-labelledby="reading-week" className="surface flex items-center gap-4 p-4 md:p-5">
      <Ring value={days / 7} size={80}>
        <span className="block font-serif text-[1.375rem] leading-none text-heading tabular-nums">{days}</span>
        <span className="mt-0.5 block text-[0.625rem] font-medium tracking-wide text-muted-foreground uppercase">of 7</span>
      </Ring>
      <div className="min-w-0">
        <h2 id="reading-week" className="font-sans text-[0.9375rem] font-semibold text-heading">
          Reading this week
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {days === 0
            ? "Open any lesson to start your week."
            : `${minutes} min over ${days} ${days === 1 ? "day" : "days"}, Monday to Sunday`}
        </p>
      </div>
    </section>
  );
}
