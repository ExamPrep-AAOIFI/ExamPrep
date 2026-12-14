"use client";

import { Check, Copy, LogOut, Play, Search, Swords, UserMinus, UserPlus, Users, X } from "lucide-react";
import { useActionState, useState, useTransition } from "react";

import {
  challengeTeamAction,
  createDuelAction,
  createTeamAction,
  duelOptionsAction,
  inviteToTeamAction,
  joinTeamByCodeAction,
  leaveTeamAction,
  removeFromTeamAction,
  respondToTeamAction,
  startDaily,
  startSpeed,
  type DuelOptionsResult,
  type FormState,
} from "@/app/challenge/actions";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_LIVE_QUESTION_COUNT,
  LIVE_QUESTION_COUNTS,
  SPEED_ROUND_LENGTHS,
  SPEED_ROUND_SECONDS,
  TEAM_NAME_LENGTH,
} from "@/lib/challenge/settings";
import { cn } from "@/lib/utils";

function FormError({ message }: { message?: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
      {message}
    </p>
  ) : null;
}

function FormDone({ message }: { message?: string | null }) {
  return message ? (
    <p role="status" className="rounded-lg border border-valid bg-valid-soft px-4 py-3 text-valid-strong">
      {message}
    </p>
  ) : null;
}

/** "Start" for the daily challenge or a speed round (with its length). */
export function StartRunForm({ kind, label }: { kind: "daily" | "speed"; label: string }) {
  const [state, action] = useActionState<FormState, FormData>(
    kind === "daily" ? () => startDaily() : startSpeed,
    {},
  );
  return (
    <form action={action} className="flex flex-col items-start gap-4">
      {kind === "speed" ? <LengthChooser /> : null}
      <StartQuizButton>
        <Play aria-hidden />
        {label}
      </StartQuizButton>
      <FormError message={state.error} />
    </form>
  );
}

/**
 * Pass `value` and `onValueChange` to keep what was typed after the form's
 * action runs (React resets uncontrolled fields of an action form).
 */
function UsernameInput({
  id,
  defaultValue,
  onChange,
  value,
  onValueChange,
}: {
  id: string;
  defaultValue?: string;
  onChange?: () => void;
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  const controlled = value !== undefined;
  return (
    <Input
      id={id}
      name="username"
      required
      autoComplete="off"
      autoCapitalize="none"
      spellCheck={false}
      placeholder="e.g. aisha_k"
      {...(controlled ? { value } : { defaultValue })}
      onChange={(e) => {
        onValueChange?.(e.target.value);
        onChange?.();
      }}
      className="h-11 sm:max-w-64"
    />
  );
}

/** Speed round length: 60, 90 or 120 seconds (from settings). */
function LengthChooser() {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-heading">Round length</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {SPEED_ROUND_LENGTHS.map((s) => (
          <label key={s} className="cursor-pointer">
            <input
              type="radio"
              name="seconds"
              value={s}
              defaultChecked={s === SPEED_ROUND_SECONDS}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-[0.9375rem] font-medium transition-colors peer-checked:border-primary peer-checked:bg-secondary peer-checked:text-primary peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/40">
              {s} seconds
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Question count: 5, 10 or 15 (from settings). */
function CountChooser({ name = "count" }: { name?: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-heading">Questions</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {LIVE_QUESTION_COUNTS.map((n) => (
          <label
            key={n}
            className="relative inline-flex min-h-11 min-w-14 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-4 font-semibold has-checked:border-primary has-checked:bg-secondary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring"
          >
            <input type="radio" name={name} value={n} defaultChecked={n === DEFAULT_LIVE_QUESTION_COUNT} className="sr-only" />
            {n}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * A duel in two steps: find the opponent (the server returns the lessons
 * you have both passed), then choose the standard, lessons and count.
 */
export function DuelForm({ initialUsername }: { initialUsername?: string }) {
  const [options, setOptions] = useState<DuelOptionsResult | null>(null);
  const [username, setUsername] = useState(initialUsername ?? "");
  const [standard, setStandard] = useState<string | null>(null);
  const [finding, startFinding] = useTransition();
  const [state, action] = useActionState<FormState, FormData>(createDuelAction, {});

  function find(formData: FormData) {
    const name = String(formData.get("username") ?? "").trim();
    startFinding(async () => {
      const result = await duelOptionsAction(name);
      setOptions(result);
      setStandard(result.ok ? (result.choices[0]?.slug ?? null) : null);
    });
  }

  const ready = options?.ok ? options : null;
  const choice = ready?.choices.find((c) => c.slug === standard) ?? null;

  return (
    <div className="grid gap-6">
      <form action={find} className="grid gap-3">
        <label htmlFor="duel-username" className="text-sm font-medium text-heading">
          Their username
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <UsernameInput
            id="duel-username"
            value={username}
            onValueChange={setUsername}
            onChange={() => setOptions(null)}
          />
          <Button type="submit" size="lg" variant={ready ? "outline" : "default"} disabled={finding}>
            <Search aria-hidden />
            {finding ? "Looking…" : "Find"}
          </Button>
        </div>
        <FormError message={options && !options.ok ? options.message : null} />
      </form>

      {ready ? (
        ready.choices.length === 0 ? (
          <p className="rounded-lg border border-info bg-info-soft px-4 py-3 text-info-strong">
            You and {ready.opponent.name} haven&apos;t passed the same lesson yet. A duel uses only lessons you have both passed.
          </p>
        ) : (
          <form action={action} className="grid gap-5">
            <input type="hidden" name="username" value={ready.opponent.username} />
            <p className="text-[0.9375rem]">
              Challenge <span className="font-semibold">{ready.opponent.name}</span> (@{ready.opponent.username}) on lessons you have
              both passed.
            </p>
            <fieldset>
              <legend className="text-sm font-medium text-heading">Standard</legend>
              <div className="mt-2 grid gap-2">
                {ready.choices.map((c) => (
                  <label
                    key={c.slug}
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-2 has-focus-visible:ring-ring"
                  >
                    <input
                      type="radio"
                      name="standard"
                      value={c.slug}
                      checked={standard === c.slug}
                      onChange={() => setStandard(c.slug)}
                      className="size-4 accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{c.label}</span>{" "}
                      <span className="text-muted-foreground">{c.title}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {choice ? (
              <fieldset key={choice.slug}>
                <legend className="text-sm font-medium text-heading">Lessons</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {choice.lessons.map((n) => (
                    <label
                      key={n}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-4 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-2 has-focus-visible:ring-ring"
                    >
                      <input type="checkbox" name="lessons" value={n} defaultChecked className="size-4 accent-primary" />
                      Lesson {n}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <CountChooser />
            <div>
              <StartQuizButton pendingLabel="Sending…">
                <Swords aria-hidden />
                Send the challenge
              </StartQuizButton>
            </div>
            <FormError message={state.error} />
          </form>
        )
      ) : null}
    </div>
  );
}

export function CreateTeamForm() {
  const [state, action] = useActionState<FormState, FormData>(createTeamAction, {});
  return (
    <form action={action} className="grid gap-3">
      <label htmlFor="team-name" className="text-sm font-medium text-heading">
        Team name
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="team-name"
          name="name"
          required
          minLength={TEAM_NAME_LENGTH.min}
          maxLength={TEAM_NAME_LENGTH.max}
          autoComplete="off"
          placeholder="e.g. Sukuk Squad"
          className="h-11 sm:max-w-72"
        />
        <StartQuizButton pendingLabel="Creating…">
          <Users aria-hidden />
          Create team
        </StartQuizButton>
      </div>
      <FormError message={state.error} />
    </form>
  );
}

export function InviteToTeamForm({ teamId }: { teamId: string }) {
  // The typed name stays after an error; it clears once the invite is sent.
  const [username, setUsername] = useState("");
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await inviteToTeamAction(teamId, prev, formData);
    if (result.done) setUsername("");
    return result;
  }, {});
  return (
    <form action={action} className="grid gap-3">
      <label htmlFor="invite-username" className="text-sm font-medium text-heading">
        Invite by username
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <UsernameInput id="invite-username" value={username} onValueChange={setUsername} />
        <StartQuizButton pendingLabel="Sending…" variant="outline">
          <UserPlus aria-hidden />
          Invite
        </StartQuizButton>
      </div>
      <FormError message={state.error} />
      <FormDone message={state.done} />
    </form>
  );
}

export function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      onClick={() => {
        const url = new URL(path, window.location.origin).toString();
        const done = () => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        };
        if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
          void navigator.share({ title: "Join my StudyHub team", url }).catch(() => undefined);
        } else {
          void navigator.clipboard?.writeText(url).then(done);
        }
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? "Link copied" : "Share invite link"}
    </Button>
  );
}

type Simple = { ok: true } | { ok: false; message: string };

function useSimple() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Simple>) => {
    setError(null);
    start(async () => {
      const result = await fn();
      if (result && !result.ok) setError(result.message);
    });
  };
  return { error, pending, run };
}

export function TeamInviteAnswer({ teamId }: { teamId: string }) {
  const { error, pending, run } = useSimple();
  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" disabled={pending} onClick={() => run(() => respondToTeamAction(teamId, true))}>
          <Check aria-hidden />
          Accept
        </Button>
        <Button size="lg" variant="outline" disabled={pending} onClick={() => run(() => respondToTeamAction(teamId, false))}>
          <X aria-hidden />
          Decline
        </Button>
      </div>
      <FormError message={error} />
    </div>
  );
}

export function RemoveMemberButton({ teamId, memberId, name, invited }: { teamId: string; memberId: string; name: string; invited: boolean }) {
  const { error, pending, run } = useSimple();
  return (
    <span className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        className="min-h-11 text-muted-foreground"
        disabled={pending}
        aria-label={invited ? `Take back the invite to ${name}` : `Remove ${name}`}
        onClick={() => {
          if (invited || window.confirm(`Remove ${name} from the team?`)) run(() => removeFromTeamAction(teamId, memberId));
        }}
      >
        <UserMinus aria-hidden />
        {invited ? "Cancel invite" : "Remove"}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-warning-strong">
          {error}
        </span>
      ) : null}
    </span>
  );
}

export function LeaveTeamButton({ teamId, isCreator }: { teamId: string; isCreator: boolean }) {
  const { error, pending, run } = useSimple();
  return (
    <div className="grid gap-2">
      <div>
        <Button
          variant="outline"
          size="lg"
          disabled={pending}
          onClick={() => {
            const note = isCreator ? " The member who joined first becomes its creator." : "";
            if (window.confirm(`Leave this team?${note}`)) run(() => leaveTeamAction(teamId));
          }}
        >
          <LogOut aria-hidden />
          Leave team
        </Button>
      </div>
      <FormError message={error} />
    </div>
  );
}

export function JoinTeamButton({ code }: { code: string }) {
  const [state, action] = useActionState<FormState>(joinTeamByCodeAction.bind(null, code), {});
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <StartQuizButton pendingLabel="Joining…">
        <Users aria-hidden />
        Join the team
      </StartQuizButton>
      <FormError message={state.error} />
    </form>
  );
}

export function ChallengeTeamForm({
  teamId,
  standards,
}: {
  teamId: string;
  standards: { slug: string; label: string; title: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(challengeTeamAction.bind(null, teamId), {});
  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-2">
        <label htmlFor="away-team" className="text-sm font-medium text-heading">
          The other team&apos;s name
        </label>
        <Input id="away-team" name="team" required autoComplete="off" maxLength={TEAM_NAME_LENGTH.max} className="h-11 sm:max-w-72" />
      </div>
      <div className="grid gap-2">
        <label htmlFor="team-standard" className="text-sm font-medium text-heading">
          Standard
        </label>
        <select
          id="team-standard"
          name="standard"
          required
          className={cn(
            "h-11 rounded-md border border-input bg-card px-3 text-[0.9375rem] sm:max-w-md",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          )}
        >
          {standards.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.label} · {s.title}
            </option>
          ))}
        </select>
        <p className="text-sm text-muted-foreground">
          Questions come from the lessons of this standard that every player in the lobby has passed.
        </p>
      </div>
      <CountChooser />
      <div>
        <StartQuizButton pendingLabel="Sending…">
          <Swords aria-hidden />
          Send the challenge
        </StartQuizButton>
      </div>
      <FormError message={state.error} />
    </form>
  );
}
