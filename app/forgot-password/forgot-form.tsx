"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { requestPasswordReset, type AuthFormState } from "@/app/auth/actions";
import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { LOGIN_NOTICES } from "@/lib/auth/errors";

export function ForgotForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(requestPasswordReset, {});
  const code = useSearchParams().get("error");
  const notice = code ? LOGIN_NOTICES[code] : undefined;
  if (state.success) return <FormMessage type="success">{state.success}</FormMessage>;
  return (
    <form action={action} className="grid gap-5">
      {state.error ? <FormMessage type="error">{state.error}</FormMessage> : notice ? <FormMessage type="info">{notice}</FormMessage> : null}
      <Field
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        defaultValue={state.values?.email}
      />
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Sending…" : "Send the reset link"}
      </Button>
    </form>
  );
}
