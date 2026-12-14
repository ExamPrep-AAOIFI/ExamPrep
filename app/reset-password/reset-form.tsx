"use client";

import { useActionState } from "react";

import { setNewPassword, type AuthFormState } from "@/app/auth/actions";
import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";

export function ResetForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(setNewPassword, {});
  return (
    <form action={action} className="grid gap-5">
      {state.error ? <FormMessage type="error">{state.error}</FormMessage> : null}
      <Field id="password" name="password" type="password" label="New password" autoComplete="new-password" minLength={8} required />
      <Field id="confirm" name="confirm" type="password" label="New password again" autoComplete="new-password" minLength={8} required />
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Saving…" : "Save my new password"}
      </Button>
    </form>
  );
}
