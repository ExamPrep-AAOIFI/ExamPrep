import type { QuickStats as Stats } from "@/lib/profile/data";

/** Lessons passed, quizzes taken, average score. */
export function QuickStats({ stats }: { stats: Stats }) {
  const items = [
    { label: "Lessons passed", value: String(stats.lessonsPassed) },
    { label: "Quizzes taken", value: String(stats.quizzesTaken) },
    {
      label: "Average score",
      value: stats.averageScore == null ? "–" : `${Math.round(stats.averageScore * 100)}%`,
    },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border border-border bg-muted/50 px-2 py-4 text-center sm:px-4">
          <dd className="font-serif text-[1.75rem] leading-none font-semibold text-heading tabular-nums">
            {item.value}
          </dd>
          <dt className="mt-2 text-xs leading-tight font-medium text-muted-foreground sm:text-sm">{item.label}</dt>
        </div>
      ))}
    </dl>
  );
}
