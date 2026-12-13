"use client";

import { useActionState, useEffect, useRef } from "react";

import { changePassword, type PasswordState } from "@/app/profile/actions";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";

/** Profile → Account: current password, new password twice. */
export function PasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.saved) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="grid gap-4">
      {/* Lets password managers update the right entry. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field id="current-password" name="current" type="password" label="Current password" autoComplete="current-password" required />
      <Field
        id="new-password"
        name="password"
        type="password"
        label="New password"
        autoComplete="new-password"
        minLength={8}
        hint="At least 8 characters."
        required
      />
      <Field id="confirm-password" name="confirm" type="password" label="New password again" autoComplete="new-password" minLength={8} required />
      <div aria-live="polite">
        {state.error ? (
          <p role="alert" className="text-sm text-invalid-strong">
            {state.error}
          </p>
        ) : state.saved ? (
          <p className="text-sm text-valid-strong">Password changed.</p>
        ) : null}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="sm:justify-self-start">
        {pending ? "Changing…" : "Change password"}
      </Button>
    </form>
  );
}
