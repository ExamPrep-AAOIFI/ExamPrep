"use client";

import { Check, Crown, LogOut, Repeat, Timer, Users, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import {
  answerLiveQuestion,
  getMatchState,
  leaveMatchAction,
  rematchAction,
  respondToMatchAction,
  startTeamAction,
} from "@/app/challenge/actions";
import { ResultCard } from "@/components/learning/result-card";
import { ClauseChip } from "@/components/study/clause-chip";
import { Avatar } from "@/components/profile/avatar";
import { Button } from "@/components/ui/button";
import type { MatchView, PlayerView } from "@/lib/challenge/live";
import { challengeRoutes } from "@/lib/challenge/routes";
import { teamScores } from "@/lib/challenge/scores";
import { LIVE_GRACE_MS, LIVE_POLL_MS, TEAM_MIN_PLAYERS_PER_SIDE, type TeamKey } from "@/lib/challenge/settings";
import { cn } from "@/lib/utils";

import { useLiveChannel } from "./use-live-channel";
import { recoverFromStaleBuild } from "@/lib/offline/stale-build";

type Runner = (fn: () => Promise<{ ok: boolean; message?: string } | void>) => void;

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * A duel or team challenge, from lobby to final scores. The server holds
 * the state; this screen re-reads it when Realtime says something changed
 * (and on a timer, more often without Realtime), and asks the server to
 * move on when a question's time is up. Answers go through a Server
 * Function, which grades them with the server's clock.
 */
export function MatchRoom({ initial, userId }: { initial: MatchView; userId: string }) {
  const [view, setView] = useState(initial);
  const [offset, setOffset] = useState(() => initial.serverNow - Date.now());
  const [now, setNow] = useState(() => initial.serverNow);
  const [error, setError] = useState<string | null>(null);
  const [answering, setAnswering] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const loading = useRef(false);

  const refresh = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const next = await getMatchState(view.id);
      if (next) {
        setView(next);
        setOffset(next.serverNow - Date.now());
      }
    } finally {
      loading.current = false;
    }
  }, [view.id]);

  const { connected, online } = useLiveChannel(`match:${view.id}`, () => void refresh(), userId);

  // The local clock, corrected to the server's.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now() + offset), 250);
    return () => window.clearInterval(t);
  }, [offset]);

  // Re-read on a timer (often without Realtime), and at each moment the
  // state must change: a question opening, its time ending.
  const done = view.status === "finished" || view.status === "expired" || view.status === "cancelled";
  useEffect(() => {
    if (done) return;
    const t = window.setInterval(() => void refresh(), connected ? LIVE_POLL_MS.realtime : LIVE_POLL_MS.fallback);
    return () => window.clearInterval(t);
  }, [connected, done, refresh]);

  const waitingToOpen = view.status === "live" && view.opensAt !== null && view.question === null && now >= view.opensAt;
  const timeUp = view.status === "live" && view.closesAt !== null && now > view.closesAt + LIVE_GRACE_MS;
  const lobbyOver = view.status === "lobby" && now > view.lobbyExpiresAt;
  useEffect(() => {
    if (waitingToOpen || timeUp || lobbyOver) void refresh();
  }, [waitingToOpen, timeUp, lobbyOver, refresh, view.index]);

  function run(fn: () => Promise<{ ok: boolean; message?: string } | void>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await fn();
        if (result && !result.ok) setError(result.message ?? "Something went wrong.");
      } catch (error) {
        if (recoverFromStaleBuild(error)) return;
        setError("That didn't go through. Check your connection and try again.");
      }
      await refresh();
    });
  }

  function answer(display: number) {
    if (answering !== null || view.mine || !view.question) return;
    setAnswering(display);
    run(async () => {
      try {
        return await answerLiveQuestion(view.id, view.index, display);
      } finally {
        setAnswering(null);
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only" aria-live="polite">
        {connected ? "Connected live" : ""}
      </p>
      {view.status === "lobby" ? (
        <Lobby view={view} now={now} online={connected ? online : null} pending={pending} run={run} />
      ) : view.status === "live" ? (
        <Live view={view} now={now} answering={answering} onAnswer={answer} />
      ) : view.status === "finished" ? (
        <Finished view={view} pending={pending} run={run} />
      ) : (
        <Closed view={view} />
      )}

      {error ? (
        <p role="alert" className="mt-5 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {error}
        </p>
      ) : null}

      {!done ? (
        <form action={leaveMatchAction.bind(null, view.id)} className="mt-10">
          <Button type="submit" variant="ghost" className="min-h-11 text-muted-foreground">
            <LogOut aria-hidden />
            {view.status === "lobby" ? (view.myStatus === "invited" ? "Not now" : "Leave the lobby") : "Leave (you can come back)"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

// ---- Lobby ------------------------------------------------------------------------

function Lobby({
  view,
  now,
  online,
  pending,
  run,
}: {
  view: MatchView;
  now: number;
  /** Who is here (presence), or null without Realtime. */
  online: Set<string> | null;
  pending: boolean;
  run: Runner;
}) {
  const left = view.lobbyExpiresAt - now;
  const host = view.players.find((p) => p.isHost);
  const joinedPlayers = view.players.filter((p) => p.status === "joined");

  if (view.kind === "duel") {
    const opponent = view.players.find((p) => !p.isHost);
    return (
      <section className="surface p-4 md:p-6">
        <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">Duel</p>
        {view.myStatus === "invited" ? (
          <>
            <h1 className="mt-2 text-2xl font-semibold">{host?.name ?? "Someone"} challenged you</h1>
            <p className="mt-1 text-muted-foreground">
              {view.standardLabel} · {lessonLine(view.lessons)} · {view.total} questions · {view.questionSeconds} seconds each
            </p>
            <p className="mt-1 text-sm text-muted-foreground" role="timer">
              The invite expires in {clock(left)}.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" disabled={pending} onClick={() => run(() => respondToMatchAction(view.id, true))}>
                <Check aria-hidden />
                Accept and play
              </Button>
              <Button size="lg" variant="outline" disabled={pending} onClick={() => run(() => respondToMatchAction(view.id, false))}>
                <X aria-hidden />
                Decline
              </Button>
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-2 text-2xl font-semibold">Waiting for {opponent?.name ?? "your opponent"}</h1>
            <p className="mt-1 text-muted-foreground">
              {view.standardLabel} · {lessonLine(view.lessons)} · {view.total} questions
            </p>
            <p className="mt-1 text-sm text-muted-foreground" role="timer">
              The invite expires in {clock(left)}.
            </p>
          </>
        )}
        <ul className="mt-5 grid gap-2">
          {view.players.map((p) => (
            <PlayerLine key={p.userId} player={p} online={online?.has(p.userId)} detail={p.status === "invited" ? "Invited" : "Ready"} />
          ))}
        </ul>
      </section>
    );
  }

  const names = view.teamNames ?? { a: "Challengers", b: "Challenged" };
  const short = (["a", "b"] as const).filter(
    (t) => joinedPlayers.filter((p) => p.team === t).length < TEAM_MIN_PLAYERS_PER_SIDE,
  );
  return (
    <section className="surface p-4 md:p-6">
      <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">Team challenge</p>
      <h1 className="mt-2 text-2xl font-semibold">
        {names.a} vs {names.b}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {view.standardLabel} · {view.total} questions · {view.questionSeconds} seconds each
      </p>
      <p className="mt-1 text-sm text-muted-foreground" role="timer">
        Lessons: those every player in the lobby has passed. The lobby closes in {clock(left)}.
      </p>

      {view.myStatus === "invited" ? (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" disabled={pending} onClick={() => run(() => respondToMatchAction(view.id, true))}>
            <Check aria-hidden />
            Join the lobby
          </Button>
          <Button size="lg" variant="outline" disabled={pending} onClick={() => run(() => respondToMatchAction(view.id, false))}>
            <X aria-hidden />
            Decline
          </Button>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {(["a", "b"] as const).map((team) => {
          const side = view.players.filter((p) => p.team === team && (p.status === "joined" || p.status === "invited"));
          return (
            <div key={team}>
              <h2 className={cn("font-sans text-[0.9375rem] font-semibold", team === "a" ? "text-primary" : "text-gold-strong")}>
                {names[team]}
                <span className="ml-2 font-normal text-muted-foreground">
                  {side.filter((p) => p.status === "joined").length} in the lobby
                </span>
              </h2>
              <ul className="mt-2 grid gap-2">
                {side.map((p) => (
                  <PlayerLine
                    key={p.userId}
                    player={p}
                    online={p.status === "joined" ? online?.has(p.userId) : undefined}
                    detail={p.status === "invited" ? "Invited" : "In the lobby"}
                  />
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        {view.isHost ? (
          <Button size="lg" disabled={pending || short.length > 0} onClick={() => run(() => startTeamAction(view.id))}>
            <Users aria-hidden />
            Start the challenge
          </Button>
        ) : view.myStatus === "joined" ? (
          <p className="text-sm text-muted-foreground">Waiting for {host?.name ?? "the host"} to start…</p>
        ) : null}
      </div>
      {view.isHost && short.length > 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Each team needs at least {TEAM_MIN_PLAYERS_PER_SIDE} players in the lobby ({short.map((t) => names[t]).join(" and ")} not yet).
        </p>
      ) : null}
    </section>
  );
}

function lessonLine(lessons: number[] | null): string {
  if (!lessons || lessons.length === 0) return "Lessons passed by everyone";
  return lessons.length === 1 ? `Lesson ${lessons[0]}` : `Lessons ${lessons.join(", ")}`;
}

function PlayerLine({ player, online, detail, right }: { player: PlayerView; online?: boolean; detail?: string; right?: React.ReactNode }) {
  return (
    <li className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
      <span className="relative">
        <Avatar url={player.avatarUrl} name={player.name} seed={player.userId} size={32} />
        {online !== undefined ? (
          <span
            aria-hidden
            className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-card", online ? "bg-valid" : "bg-muted-foreground/40")}
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 truncate font-medium">
          {player.name}
          {player.isMe ? <span className="text-sm font-normal text-muted-foreground">(you)</span> : null}
          {player.isHost ? <Crown aria-label="Host" className="size-3.5 text-gold-strong" /> : null}
        </span>
        {detail || online !== undefined ? (
          <span className="block text-sm text-muted-foreground">
            {[detail, online === undefined ? null : online ? "Online" : "Not here yet"].filter(Boolean).join(" · ")}
          </span>
        ) : null}
      </span>
      {right}
    </li>
  );
}

// ---- Live ---------------------------------------------------------------------------

function Scoreboard({ view, showAnswered }: { view: MatchView; showAnswered: boolean }) {
  const players = [...view.players].filter((p) => p.status === "joined" || p.status === "left").sort((a, b) => b.score - a.score);
  const teams = view.kind === "team" ? teamScores(view.players) : null;
  return (
    <section aria-label="Scores" className="mt-6">
      {teams ? (
        <div className="mb-3 grid grid-cols-2 gap-3">
          {(["a", "b"] as const).map((t) => (
            <div key={t} className={cn("rounded-lg border px-3 py-2", t === "a" ? "border-primary/40" : "border-gold")}>
              <p className={cn("truncate text-sm font-semibold", t === "a" ? "text-primary" : "text-gold-strong")}>{view.teamNames?.[t]}</p>
              <p className="text-lg font-semibold tabular-nums">{teams[t].average} <span className="text-sm font-normal text-muted-foreground">avg</span></p>
            </div>
          ))}
        </div>
      ) : null}
      <ul className="grid gap-2">
        {players.map((p) => (
          <PlayerLine
            key={p.userId}
            player={p}
            detail={[view.kind === "team" && p.team ? view.teamNames?.[p.team] : null, p.status === "left" ? "Left" : null].filter(Boolean).join(" · ") || undefined}
            right={
              <span className="flex items-center gap-2">
                {showAnswered ? (
                  <span className={cn("text-xs font-semibold", p.answered ? "text-valid-strong" : "text-muted-foreground")}>
                    {p.answered ? "Answered" : "Thinking…"}
                  </span>
                ) : null}
                <span className="min-w-10 text-right font-semibold tabular-nums">{p.score}</span>
              </span>
            }
          />
        ))}
      </ul>
    </section>
  );
}

function Live({
  view,
  now,
  answering,
  onAnswer,
}: {
  view: MatchView;
  now: number;
  answering: number | null;
  onAnswer: (display: number) => void;
}) {
  const q = view.question;
  const opensIn = view.opensAt !== null ? view.opensAt - now : 0;
  const leftMs = view.closesAt !== null ? view.closesAt - now : 0;
  const share = Math.max(0, Math.min(1, leftMs / (view.questionSeconds * 1000)));

  if (!q || opensIn > 0) {
    return (
      <div>
        <section className="surface p-4 text-center md:p-6" aria-live="polite">
          {view.previous ? <RoundSummary view={view} /> : null}
          <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">
            Question {view.index + 1} of {view.total}
          </p>
          <p className="mt-2 font-serif text-5xl font-semibold text-heading tabular-nums">{Math.max(1, Math.ceil(opensIn / 1000))}</p>
        </section>
        <Scoreboard view={view} showAnswered={false} />
      </div>
    );
  }

  const lettered = q.type !== "true_false";
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-primary">
          Question {view.index + 1} of {view.total}
        </span>
        <span className="flex-1" />
        <span
          role="timer"
          aria-label={`${Math.ceil(Math.max(0, leftMs) / 1000)} seconds left`}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold tabular-nums",
            leftMs <= 5000 ? "border-warning bg-warning-soft text-warning-strong" : "border-border",
          )}
        >
          <Timer aria-hidden className="size-4" />
          {Math.ceil(Math.max(0, leftMs) / 1000)}s
        </span>
      </div>
      <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width] duration-200 ease-linear" style={{ width: `${share * 100}%` }} />
      </div>
      <fieldset key={view.index} className="mt-6 animate-fade-in">
        <legend className="block w-full font-serif text-[1.375rem] leading-snug font-semibold text-heading md:text-2xl">{q.prompt}</legend>
        <div role="radiogroup" aria-label="Options" className="mt-5 grid gap-3">
          {q.options.map((text, i) => {
            const mine = view.mine;
            const isChosen = mine ? mine.display === i : answering === i;
            const isAnswer = mine?.correctIndex === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={isChosen}
                disabled={!!mine || answering !== null || leftMs <= 0}
                onClick={() => onAnswer(i)}
                className={cn(
                  "flex min-h-14 w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[1.0625rem] leading-snug transition-colors duration-150",
                  mine
                    ? isAnswer
                      ? "border-valid bg-valid-soft text-valid-strong"
                      : isChosen
                        ? "border-invalid bg-invalid-soft text-invalid-strong"
                        : "border-border bg-card text-muted-foreground"
                    : isChosen
                      ? "border-primary bg-secondary ring-1 ring-primary"
                      : "border-border bg-card hover:border-primary/40",
                )}
              >
                <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-current/40 text-xs font-semibold">
                  {lettered ? String.fromCharCode(65 + i) : null}
                </span>
                <span className="min-w-0 flex-1">
                  {lettered ? <span className="sr-only">{`Option ${String.fromCharCode(65 + i)}: `}</span> : null}
                  {text}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <p className="mt-4 min-h-6 text-[0.9375rem] font-semibold" aria-live="polite">
        {view.mine ? (view.mine.correct ? <span className="text-valid-strong">Correct · +{view.mine.points}</span> : <span className="text-invalid-strong">Not this time</span>) : null}
        {view.mine ? <span className="ml-2 font-normal text-muted-foreground">Waiting for the others…</span> : null}
      </p>
      <Scoreboard view={view} showAnswered />
    </div>
  );
}

// ---- The end --------------------------------------------------------------------------

function RoundSummary({ view }: { view: MatchView }) {
  const prev = view.previous!;
  const byId = new Map(view.players.map((p) => [p.userId, p]));
  return (
    <div className="mb-5 text-left">
      <p className="text-sm font-semibold text-muted-foreground">Question {prev.index + 1}</p>
      <p className="mt-1 font-serif text-lg leading-snug font-semibold">{prev.prompt}</p>
      <p className="mt-2 rounded-lg border border-valid bg-valid-soft px-3 py-2 text-valid-strong">
        <Check aria-hidden className="mr-1 inline size-4" />
        <span className="sr-only">Correct answer: </span>
        {prev.correctText}
      </p>
      {prev.explanation ? (
        <div className="mt-2 rounded-lg border border-gold bg-gold-soft px-3 py-2 text-[0.9375rem] leading-relaxed">
          <p>{prev.explanation}</p>
          {prev.clause ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-gold-strong">
              <span className="font-semibold">Clause</span>
              {prev.clause
                .split(/[,;]/)
                .map((c) => c.trim())
                .filter(Boolean)
                .map((c) => (
                  <ClauseChip key={c} clause={c} />
                ))}
            </p>
          ) : null}
        </div>
      ) : null}
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2" aria-label="This round">
        {prev.results.map((r) => {
          const p = byId.get(r.userId);
          return (
            <li key={r.userId} className="flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm">
              {r.correct ? (
                <Check aria-hidden className="size-4 text-valid-strong" />
              ) : (
                <X aria-hidden className="size-4 text-invalid-strong" />
              )}
              <span className="min-w-0 flex-1 truncate">
                {p?.name ?? "Player"}
                {p?.isMe ? " (you)" : ""}
              </span>
              <span className="text-muted-foreground">
                {r.correct === null ? "No answer" : r.correct ? `+${r.points}` : "Wrong"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Finished({ view, pending, run }: { view: MatchView; pending: boolean; run: Runner }) {
  const players = view.players.filter((p) => p.status === "joined" || p.status === "left");
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const me = view.players.find((p) => p.isMe);
  let headline: string;
  if (view.kind === "team") {
    const t = teamScores(view.players);
    const winner: TeamKey | null = t.a.average === t.b.average ? null : t.a.average > t.b.average ? "a" : "b";
    headline = winner ? `${view.teamNames?.[winner]} wins${winner === view.myTeam ? ": your team!" : ""}` : "It's a draw";
  } else {
    const [first, second] = ranked;
    headline = !first || (second && first.score === second.score) ? "It's a draw" : first.isMe ? "You won!" : `${first.name} won`;
  }
  return (
    <div>
      <section className="surface p-4 text-center md:p-6">
        <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">
          {view.kind === "team" ? "Team challenge" : "Duel"} · Final
        </p>
        <h1 className="mt-2 text-3xl font-semibold">{headline}</h1>
        {me && (me.status === "joined" || me.status === "left") ? (
          <p className="mt-1 text-muted-foreground">
            You: {me.score} points · {me.correct} of {view.total} correct
          </p>
        ) : null}
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          {view.canRematch ? (
            <Button size="lg" disabled={pending} onClick={() => run(() => rematchAction(view.id))}>
              <Repeat aria-hidden />
              Rematch
            </Button>
          ) : null}
          <Button asChild size="lg" variant="outline">
            <Link href={challengeRoutes.mine}>My challenges</Link>
          </Button>
        </div>
      </section>
      <Scoreboard view={view} showAnswered={false} />
      {view.review && view.review.length > 0 ? (
        <section aria-labelledby="review-heading" className="mt-10">
          <h2 id="review-heading" className="font-sans text-sm font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Your answers
          </h2>
          <ol className="mt-3 grid gap-4">
            {view.review.map((item, i) => (
              <li key={i}>
                <ResultCard item={item} number={i + 1} standard={item.standard} lesson={item.lesson} letters />
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

function Closed({ view }: { view: MatchView }) {
  const message =
    view.status === "expired"
      ? view.kind === "duel"
        ? "This invite expired before the duel started."
        : "This lobby closed before the challenge started."
      : view.players.some((p) => p.status === "declined")
        ? "The invite was declined."
        : "This challenge was cancelled.";
  return (
    <section className="surface p-4 md:p-6">
      <h1 className="text-2xl font-semibold">Challenge closed</h1>
      <p className="mt-1 text-muted-foreground">{message}</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href={view.kind === "team" ? challengeRoutes.teams : challengeRoutes.duel}>Start a new one</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={challengeRoutes.home}>Back to Challenge</Link>
        </Button>
      </div>
    </section>
  );
}
