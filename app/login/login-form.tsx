"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { logIn, type AuthFormState } from "@/app/auth/actions";
import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { LOGIN_NOTICES } from "@/lib/auth/errors";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    logIn,
    {},
  );
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error");
  const notice = errorCode ? LOGIN_NOTICES[errorCode] : undefined;

  return (
    <form action={action} className="grid gap-5">
      {state.error ? (
        <FormMessage type="error">{state.error}</FormMessage>
      ) : notice ? (
        <FormMessage type="info">{notice}</FormMessage>
      ) : null}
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
      <Field
        id="password"
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
      />
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
    </form>
  );
}
