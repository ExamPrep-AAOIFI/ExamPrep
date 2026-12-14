"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * A labelled text input sized for touch (48px tall). Password fields get a
 * Show / Hide button, so people can check what they typed.
 */
export function Field({
  label,
  hint,
  type,
  ...inputProps
}: React.ComponentProps<typeof Input> & {
  id: string;
  label: string;
  hint?: string;
}) {
  const [shown, setShown] = useState(false);
  const hintId = hint ? `${inputProps.id}-hint` : undefined;
  const isPassword = type === "password";
  return (
    <div className="grid gap-2">
      <Label htmlFor={inputProps.id} className="text-base">
        {label}
      </Label>
      <div className="relative">
        <Input
          className={isPassword ? "h-12 pr-14 text-base md:text-base" : "h-12 text-base md:text-base"}
          aria-describedby={hintId}
          type={isPassword && shown ? "text" : type}
          {...(isPassword ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } : {})}
          {...inputProps}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            aria-controls={inputProps.id}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {shown ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
