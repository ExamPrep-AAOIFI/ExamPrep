"use client";

import { Check, LoaderCircle } from "lucide-react";
import { useActionState, useState } from "react";

import { replyToMessage, type InboxActionState } from "@/app/admin/inbox/actions";
import { Button } from "@/components/ui/button";
import { FEEDBACK_STATUS_LABELS, FEEDBACK_STATUSES, REPLY_MAX, type FeedbackStatus } from "@/lib/help/feedback";
import { cn } from "@/lib/utils";

import { Field, selectClass, textareaClass } from "./admin-ui";

/** Reply in the app, and/or change the status (New, Replied, Closed). */
export function ReplyForm({
  id,
  status,
  reply,
}: {
  id: string;
  status: FeedbackStatus;
  reply: string | null;
}) {
  const [state, action, pending] = useActionState<InboxActionState, FormData>(replyToMessage, {});
  const [text, setText] = useState(reply ?? "");
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="id" value={id} />
      <Field
        id="reply"
        label={reply ? "Your reply (editing sends a new notification)" : "Your reply"}
        hint={
          <span className="flex justify-between gap-3">
            <span>The sender gets a notification and sees it under My messages.</span>
            <span className="tabular-nums">
              {text.trim().length} / {REPLY_MAX}
            </span>
          </span>
        }
      >
        <textarea
          id="reply"
          name="reply"
          rows={6}
          value={text}
          maxLength={REPLY_MAX}
          onChange={(e) => setText(e.target.value)}
          aria-describedby="reply-hint"
          className={textareaClass}
        />
      </Field>
      <Field id="message-status" label="Status" hint="Sending a reply sets it to Replied, unless you choose Closed.">
        <select id="message-status" name="status" defaultValue={status} className={cn(selectClass, "sm:max-w-60")}>
          {FEEDBACK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {FEEDBACK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {reply ? "Save" : "Send reply"}
        </Button>
        <span aria-live="polite">
          {pending ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              Saving…
            </span>
          ) : state.error ? (
            <span role="alert" className="text-sm font-medium text-invalid-strong">
              {state.error}
            </span>
          ) : state.saved ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-valid-strong">
              <Check aria-hidden className="size-4" />
              Saved
            </span>
          ) : null}
        </span>
      </div>
    </form>
  );
}
