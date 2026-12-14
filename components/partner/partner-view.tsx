"use client";

import { Bell, Check, HeartHandshake, X } from "lucide-react";
import { useState, useTransition } from "react";

import {
  answerPartnerAction,
  askPartnerAction,
  endPartnerAction,
  nudgePartnerAction,
} from "@/app/profile/partner/actions";
import { Avatar } from "@/components/profile/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WeekDayView = { day: string; minutes: number; goal: number };
export type PersonWeekView = { days: WeekDayView[]; streak: number; studiedDays: number; minutes: number };
export type PersonView = { id: string; name: string; username: string; avatarUrl: string | null };

export type PartnerViewState =
  | { kind: "none"; friends: PersonView[] }
  | { kind: "incoming"; id: string; person: PersonView }
  | { kind: "outgoing"; id: string; person: PersonView }
  | { kind: "partner"; id: string; person: PersonView; mine: PersonWeekView; theirs: PersonWeekView; canNudge: boolean };

const weekday = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "narrow", timeZone: "UTC" });

/** Seven small bars: minutes each day against that day's goal. */
function WeekBars({ title, week }: { title: string; week: PersonWeekView }) {
  const max = Math.max(...week.days.map((d) => Math.max(d.minutes, d.goal)), 1);
  return (
    <div className="surface p-4 md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-semibold">{title}</h3>
        <span className="text-sm text-muted-foreground">
          {week.studiedDays} of 7 days · {week.streak}-day streak
        </span>
      </div>
      <ol className="mt-4 grid h-24 grid-cols-7 items-end gap-2" aria-label={`${title}: minutes each day`}>
        {week.days.map((d) => (
          <li key={d.day} className="flex h-full flex-col items-center justify-end gap-1">
            <span className="sr-only">
              {d.day}: {d.minutes} minutes
            </span>
            <span
              aria-hidden
              className={cn(
                "w-full rounded-t-sm",
                d.minutes >= d.goal ? "bg-primary" : d.minutes > 0 ? "bg-primary/45" : "bg-muted",
              )}
              style={{ height: `${Math.max(6, (d.minutes / max) * 100)}%` }}
            />
            <span aria-hidden className="text-xs text-muted-foreground">
              {weekday(d.day)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function PartnerView({ state }: { state: PartnerViewState }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [chosen, setChosen] = useState("");

  const act = (work: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const r = await work();
      setMessage(r.message ? { ok: r.ok, text: r.message } : null);
    });

  const feedback = message ? (
    <p role={message.ok ? "status" : "alert"} className={cn("mt-3 text-sm", message.ok ? "text-valid-strong" : "text-invalid-strong")}>
      {message.text}
    </p>
  ) : null;

  if (state.kind === "none") {
    return (
      <div className="grid gap-4">
        <div className="surface p-4 md:p-5">
          <HeartHandshake aria-hidden className="size-8 text-primary" />
          <h2 className="mt-3 text-xl font-semibold">Study with a partner</h2>
          <p className="mt-1 text-[0.9375rem] text-muted-foreground">
            Choose one friend. You&apos;ll see each other&apos;s week, and each of you can send one friendly nudge a day.
            Your notes, scores and answers stay private.
          </p>
          {state.friends.length === 0 ? (
            <p className="mt-4 text-[0.9375rem]">Add a friend first in Profile → Friends.</p>
          ) : (
            <div className="mt-4 grid gap-3">
              <label htmlFor="partner-friend" className="text-sm font-medium">
                Friend
              </label>
              <select
                id="partner-friend"
                value={chosen}
                onChange={(e) => setChosen(e.target.value)}
                className="h-11 rounded-lg border border-input bg-card px-3 text-base"
              >
                <option value="">Choose a friend</option>
                {state.friends.map((f) => (
                  <option key={f.id} value={f.username}>
                    {f.name} (@{f.username})
                  </option>
                ))}
              </select>
              <Button size="lg" disabled={!chosen || pending} onClick={() => act(() => askPartnerAction(chosen))}>
                {pending ? "Sending…" : "Ask to be study partners"}
              </Button>
            </div>
          )}
          {feedback}
        </div>
      </div>
    );
  }

  const header = (
    <div className="flex items-center gap-3">
      <Avatar url={state.person.avatarUrl} name={state.person.name} seed={state.person.id} size={48} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{state.person.name}</p>
        <p className="truncate text-sm text-muted-foreground">@{state.person.username}</p>
      </div>
    </div>
  );

  if (state.kind === "incoming") {
    return (
      <div className="surface p-4 md:p-5">
        {header}
        <p className="mt-4 text-[0.9375rem]">wants to be your study partner.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button size="lg" disabled={pending} onClick={() => act(() => answerPartnerAction(state.id, true))}>
            <Check aria-hidden />
            Accept
          </Button>
          <Button size="lg" variant="outline" disabled={pending} onClick={() => act(() => answerPartnerAction(state.id, false))}>
            <X aria-hidden />
            Decline
          </Button>
        </div>
        {feedback}
      </div>
    );
  }

  if (state.kind === "outgoing") {
    return (
      <div className="surface p-4 md:p-5">
        {header}
        <p className="mt-4 text-[0.9375rem] text-muted-foreground">Your request is waiting for an answer.</p>
        <Button className="mt-4" size="lg" variant="outline" disabled={pending} onClick={() => act(() => endPartnerAction(state.id))}>
          Cancel request
        </Button>
        {feedback}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="surface p-4 md:p-5">
        {header}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button size="lg" disabled={pending || !state.canNudge} onClick={() => act(() => nudgePartnerAction(state.id))}>
            <Bell aria-hidden />
            {state.canNudge ? "Send a nudge" : "Nudged today"}
          </Button>
        </div>
        {feedback}
      </div>
      <WeekBars title={state.person.name.split(" ")[0] || "Partner"} week={state.theirs} />
      <WeekBars title="You" week={state.mine} />
      <Button
        variant="ghost"
        className="justify-self-start text-muted-foreground"
        disabled={pending}
        onClick={() => {
          if (window.confirm(`Stop being study partners with ${state.person.name}?`)) act(() => endPartnerAction(state.id));
        }}
      >
        End partnership
      </Button>
    </div>
  );
}
