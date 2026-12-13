import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** A labelled text input sized for touch (48px tall). */
export function Field({
  label,
  hint,
  ...inputProps
}: React.ComponentProps<typeof Input> & {
  id: string;
  label: string;
  hint?: string;
}) {
  const hintId = hint ? `${inputProps.id}-hint` : undefined;
  return (
    <div className="grid gap-2">
      <Label htmlFor={inputProps.id} className="text-base">
        {label}
      </Label>
      <Input
        className="h-12 text-base md:text-base"
        aria-describedby={hintId}
        {...inputProps}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
