import { Progress } from "@/components/ui/progress";

/** A labelled progress bar with a short explanation underneath. */
export function ProgressMeter({
  label,
  description,
  value,
  tone = "primary",
}: {
  label: string;
  description: string;
  value: number;
  tone?: "primary" | "gold";
}) {
  const id = `meter-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <span id={id} className="text-[0.9375rem] font-semibold">
          {label}
        </span>
        <span className="font-serif text-lg font-semibold tabular-nums">
          {Math.round(value)}%
        </span>
      </div>
      <Progress value={value} tone={tone} aria-labelledby={id} />
      <p className="text-sm leading-snug text-muted-foreground">{description}</p>
    </div>
  );
}
