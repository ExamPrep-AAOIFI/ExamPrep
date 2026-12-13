"use client";

import { Play, Swords, Users } from "lucide-react";
import { useActionState } from "react";

import {
  createDuelAction,
  createTeamAction,
  joinTeamAction,
  startDaily,
  startSpeed,
  type FormState,
} from "@/app/challenge/actions";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { Input } from "@/components/ui/input";
import { TEAM_CODE_LENGTH } from "@/lib/challenge/settings";

function FormError({ state }: { state: FormState }) {
  return state.error ? (
    <p role="alert" className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
      {state.error}
    </p>
  ) : null;
}

/** "Start" for the daily challenge or a speed round. */
export function StartRunForm({ kind, label }: { kind: "daily" | "speed"; label: string }) {
  const [state, action] = useActionState<FormState>(kind === "daily" ? startDaily : startSpeed, {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <StartQuizButton>
        <Play aria-hidden />
        {label}
      </StartQuizButton>
      <FormError state={state} />
    </form>
  );
}

export function DuelForm() {
  const [state, action] = useActionState<FormState, FormData>(createDuelAction, {});
  return (
    <form action={action} className="grid gap-3">
      <label htmlFor="username" className="text-sm font-medium text-heading">
        Their username
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="username"
          name="username"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="e.g. aisha_k"
          className="h-11 sm:max-w-64"
        />
        <StartQuizButton pendingLabel="Sending…">
          <Swords aria-hidden />
          Send the challenge
        </StartQuizButton>
      </div>
      <FormError state={state} />
    </form>
  );
}

export function CreateTeamForm() {
  const [state, action] = useActionState<FormState>(createTeamAction, {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <StartQuizButton pendingLabel="Creating…">
        <Users aria-hidden />
        Create a team challenge
      </StartQuizButton>
      <FormError state={state} />
    </form>
  );
}

export function JoinTeamForm() {
  const [state, action] = useActionState<FormState, FormData>(joinTeamAction, {});
  return (
    <form action={action} className="grid gap-3">
      <label htmlFor="code" className="text-sm font-medium text-heading">
        Code
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="code"
          name="code"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={TEAM_CODE_LENGTH + 2}
          placeholder={"A".repeat(TEAM_CODE_LENGTH)}
          className="h-11 font-mono tracking-[0.2em] uppercase sm:max-w-48"
        />
        <StartQuizButton pendingLabel="Joining…" variant="outline">
          Join
        </StartQuizButton>
      </div>
      <FormError state={state} />
    </form>
  );
}
