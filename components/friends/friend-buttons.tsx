"use client";

import { Ban, Check, Swords, UserMinus, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";

import {
  addFriendAction,
  type FriendState,
  addFriendByUsername,
  blockAction,
  cancelFriendRequest,
  removeFriendAction,
  respondToFriendRequest,
  unblockAction,
} from "@/app/profile/friends/actions";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { challengeRoutes } from "@/lib/challenge/routes";
import type { Result } from "@/lib/friends/data";

/** Wraps a friend action: pending state and the message it returns. */
function useFriendAction() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const runAction = (work: () => Promise<Result>) =>
    start(async () => {
      const result = await work();
      setMessage(result.message ? { ok: result.ok, text: result.message } : null);
    });
  return { pending, message, runAction };
}

function Message({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-valid-strong" : "text-sm text-invalid-strong"}>
      {message.text}
    </p>
  );
}

/** "Add a friend" by username. */
export function AddFriendForm() {
  // The typed name stays after an error; it clears once the request is sent.
  const [username, setUsername] = useState("");
  const [state, action, pending] = useActionState(
    async (prev: FriendState, formData: FormData) => {
      const result = await addFriendAction(prev, formData);
      if (result?.ok) setUsername("");
      return result;
    },
    undefined,
  );
  return (
    <form action={action} className="surface grid gap-3 p-4 md:p-5">
      <label htmlFor="friend-username" className="font-medium text-heading">
        Add a friend
      </label>
      <div className="flex gap-2">
        <Input
          id="friend-username"
          name="username"
          placeholder="Their username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={40}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="h-11 min-w-0 flex-1"
          required
        />
        <Button type="submit" size="lg" disabled={pending}>
          <UserPlus aria-hidden />
          {pending ? "Sending…" : "Send"}
        </Button>
      </div>
      {state?.message ? (
        <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-sm text-valid-strong" : "text-sm text-invalid-strong"}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/** Accept / Decline for a request someone sent you. */
export function RequestAnswer({ requestId }: { requestId: string }) {
  const { pending, message, runAction } = useFriendAction();
  return (
    <div className="grid justify-items-end gap-1">
      <div className="flex gap-2">
        <Button size="sm" className="min-h-11" disabled={pending} onClick={() => runAction(() => respondToFriendRequest(requestId, true))}>
          <Check aria-hidden />
          Accept
        </Button>
        <Button size="sm" variant="outline" className="min-h-11" disabled={pending} onClick={() => runAction(() => respondToFriendRequest(requestId, false))}>
          Decline
        </Button>
      </div>
      <Message message={message} />
    </div>
  );
}

export function CancelRequestButton({ requestId }: { requestId: string }) {
  const { pending, message, runAction } = useFriendAction();
  return (
    <div className="grid justify-items-end gap-1">
      <Button size="sm" variant="outline" className="min-h-11" disabled={pending} onClick={() => runAction(() => cancelFriendRequest(requestId))}>
        <X aria-hidden />
        Cancel
      </Button>
      <Message message={message} />
    </div>
  );
}

/** Opens the live duel with this friend's username filled in. */
export function ChallengeLink({ username, name }: { username: string; name?: string }) {
  return (
    <Button asChild size="sm" variant="outline" className="min-h-11">
      <Link
        href={`${challengeRoutes.duel}?username=${encodeURIComponent(username)}`}
        aria-label={name ? `Challenge ${name} to a duel` : undefined}
      >
        <Swords aria-hidden />
        Challenge
      </Link>
    </Button>
  );
}

export function RemoveFriendButton({ username, name }: { username: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button size="sm" variant="ghost" className="min-h-11" aria-label={`Remove ${name}`}>
          <UserMinus aria-hidden />
          <span className="sr-only sm:not-sr-only">Remove</span>
        </Button>
      }
      title={`Remove ${name}?`}
      description="You stop being friends. They aren't told, and you can send a new request later."
      confirmLabel="Remove"
      onConfirm={async () => {
        const r = await removeFriendAction(username);
        return r.ok ? { ok: true } : { ok: false, error: r.message };
      }}
    />
  );
}

export function BlockButton({ username, name, compact = false }: { username: string; name: string; compact?: boolean }) {
  return (
    <ConfirmDialog
      destructive
      trigger={
        <Button size="sm" variant="ghost" className="min-h-11 text-invalid-strong" aria-label={`Block ${name}`}>
          <Ban aria-hidden />
          <span className={compact ? "sr-only sm:not-sr-only" : undefined}>Block</span>
        </Button>
      }
      title={`Block ${name}?`}
      description="They can't send you friend requests, challenge you or invite you to a team, and they see your profile as private. Any friendship or request between you ends. They aren't told."
      confirmLabel="Block"
      onConfirm={async () => {
        const r = await blockAction(username);
        return r.ok ? { ok: true } : { ok: false, error: r.message };
      }}
    />
  );
}

export function UnblockButton({ username }: { username: string }) {
  const { pending, message, runAction } = useFriendAction();
  return (
    <div className="grid justify-items-end gap-1">
      <Button size="sm" variant="outline" className="min-h-11" disabled={pending} onClick={() => runAction(() => unblockAction(username))}>
        Unblock
      </Button>
      <Message message={message} />
    </div>
  );
}

/** The main button on someone's public profile. */
export function ProfileFriendButton({ username, relation }: { username: string; relation: "friends" | "request_sent" | "request_received" | "none" }) {
  const { pending, message, runAction } = useFriendAction();
  if (relation === "request_sent") {
    return (
      <Button size="lg" variant="outline" disabled>
        Request sent
      </Button>
    );
  }
  if (relation === "friends") return null;
  return (
    <div className="grid gap-1">
      <Button size="lg" disabled={pending} onClick={() => runAction(() => addFriendByUsername(username))}>
        {relation === "request_received" ? <Check aria-hidden /> : <UserPlus aria-hidden />}
        {relation === "request_received" ? "Accept friend request" : "Add friend"}
      </Button>
      <Message message={message} />
    </div>
  );
}
