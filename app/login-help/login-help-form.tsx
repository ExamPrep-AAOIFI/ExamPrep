"use client";

import { useActionState } from "react";

import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";

import { requestLoginHelp, type LoginHelpState } from "./actions";

export function LoginHelpForm() {
  const [state, action, pending] = useActionState<LoginHelpState, FormData>(requestLoginHelp, {});
  if (state.sent) {
    return (
      <FormMessage type="success">
        <p className="font-medium">Thank you. Your request is with our admins.</p>
        <p className="mt-1 text-sm">
          We&apos;ll check your account and email you. Watch your inbox and spam folder for a message from StudyHub.
        </p>
      </FormMessage>
    );
  }
  return (
    <form action={action} className="grid gap-5">
      {state.error ? <FormMessage type="error">{state.error}</FormMessage> : null}
      <Field id="name" name="name" label="Your name" autoComplete="name" maxLength={80} defaultValue={state.values?.name} />
      <Field
        id="email"
        name="email"
        type="email"
        label="The email you signed up with"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        defaultValue={state.values?.email}
      />
      <div className="grid gap-2">
        <label htmlFor="message" className="text-sm font-medium">
          What happens when you try to log in?
        </label>
        <textarea
          id="message"
          name="message"
          required
          minLength={5}
          maxLength={1000}
          rows={4}
          defaultValue={state.values?.message}
          placeholder="For example: it says my password is wrong, or the email never arrives."
          className="rounded-lg border border-input bg-card px-3 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
        />
      </div>
      {/* Left empty by people; bots tend to fill it in. */}
      <div aria-hidden className="hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-sm text-muted-foreground">Never send your password. We&apos;ll never ask for it.</p>
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Sending…" : "Ask an admin for help"}
      </Button>
    </form>
  );
}
