"use client";

import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { checkUsername } from "@/app/auth/username-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { USERNAME_MAX, usernameProblem, type UsernameCheck } from "@/lib/auth/username";
import { cn } from "@/lib/utils";

type Status = UsernameCheck | "idle" | "checking";

/**
 * Username input with a live "available / taken" check (debounced, done by
 * a Server Function). The server checks again when the form is submitted.
 */
export function UsernameField({
  defaultValue = "",
  autoFocus,
}: {
  defaultValue?: string;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  // The server's answer for the last name checked.
  const [checked, setChecked] = useState<{ name: string; result: UsernameCheck } | null>(null);

  const name = value.trim();
  const hint = name ? usernameProblem(name) : null;
  const status: Status = !name
    ? "idle"
    : hint
      ? "invalid"
      : checked?.name === name
        ? checked.result
        : "checking";

  useEffect(() => {
    if (!name || usernameProblem(name)) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const result = await checkUsername(name).catch(() => "unknown" as const);
      if (!cancelled) setChecked({ name, result });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [name]);

  const message =
    status === "available"
      ? `@${value.trim()} is available`
      : status === "taken"
        ? "That username is taken. Try another one."
        : status === "checking"
          ? "Checking…"
          : status === "invalid"
            ? hint
            : "3–20 letters, numbers or _. You can change it later.";

  return (
    <div className="grid gap-2">
      <Label htmlFor="username" className="text-base">
        Username
      </Label>
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-muted-foreground"
        >
          @
        </span>
        <Input
          id="username"
          name="username"
          required
          autoFocus={autoFocus}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={USERNAME_MAX}
          pattern="[A-Za-z0-9_]{3,20}"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\s/g, ""))}
          aria-describedby="username-status"
          aria-invalid={status === "taken" || status === "invalid" ? true : undefined}
          className="h-12 pl-7 text-base md:text-base"
        />
      </div>
      <p
        id="username-status"
        aria-live="polite"
        className={cn(
          "flex items-center gap-1.5 text-sm",
          status === "available" && "text-valid-strong",
          (status === "taken" || status === "invalid") && "text-invalid-strong",
          (status === "idle" || status === "checking" || status === "unknown") &&
            "text-muted-foreground",
        )}
      >
        {status === "available" ? <CircleCheck aria-hidden className="size-4" /> : null}
        {status === "taken" || status === "invalid" ? (
          <CircleAlert aria-hidden className="size-4" />
        ) : null}
        {status === "checking" ? (
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
        ) : null}
        {message}
      </p>
    </div>
  );
}
