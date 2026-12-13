"use client";

import { CircleCheck, Flag, ImagePlus, Mail, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";

import { sendMessage } from "@/app/help/actions";
import { Field, selectClass, textareaClass } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FEEDBACK_BUCKET,
  FEEDBACK_TOPICS,
  MESSAGE_MAX,
  MESSAGE_MIN,
  MESSAGES_PER_DAY,
  SCREENSHOT_MAX_BYTES,
  SCREENSHOT_TYPES,
  SUBJECT_MAX,
  SUBJECT_MIN,
  type FeedbackTopic,
} from "@/lib/help/feedback";
import { profileRoutes } from "@/lib/profile/routes";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/**
 * Contact us / Request a feature. The optional screenshot goes to the
 * private "feedback" bucket (feedback/<user id>/…) with the browser
 * client; the message itself goes through the sendMessage Server Function.
 */
export function ContactForm({
  userId,
  email,
  initialTopic,
}: {
  userId: string;
  email: string;
  initialTopic: FeedbackTopic;
}) {
  const [topic, setTopic] = useState<FeedbackTopic>(initialTopic);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const length = message.trim().length;
  const tooShort = length > 0 && length < MESSAGE_MIN;

  function pickFile(next: File | undefined) {
    if (!next) return;
    if (!SCREENSHOT_TYPES.includes(next.type)) return setError("Please choose a JPEG, PNG, WebP or GIF image.");
    if (next.size > SCREENSHOT_MAX_BYTES) return setError("Please choose an image under 2 MB.");
    setError(null);
    if (preview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  function clearFile() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (subject.trim().length < SUBJECT_MIN) return setError(`Please write a subject (at least ${SUBJECT_MIN} characters).`);
    if (length < MESSAGE_MIN) return setError(`Please write at least ${MESSAGE_MIN} characters.`);
    if (length > MESSAGE_MAX) return setError(`Please keep your message under ${MESSAGE_MAX} characters.`);
    setError(null);
    startTransition(async () => {
      let path: string | null = null;
      const storage = getSupabaseEnv() ? createClient().storage.from(FEEDBACK_BUCKET) : null;
      if (file) {
        if (!storage) return setError("Screenshots aren't available yet.");
        path = `${userId}/${Date.now()}.${EXTENSIONS[file.type] ?? "png"}`;
        const { error: uploadError } = await storage.upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) return setError("Your screenshot could not be uploaded. Try a smaller image, or send without it.");
      }
      let result;
      try {
        result = await sendMessage({ topic, subject, message, screenshotPath: path });
      } catch {
        result = { ok: false as const, error: "Your message could not be sent. Check your connection and try again." };
      }
      if (!result.ok) {
        if (path && storage) await storage.remove([path]); // don't leave an orphan file
        return setError(result.error);
      }
      clearFile();
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="surface p-4 text-center md:p-5" role="status">
        <CircleCheck aria-hidden className="mx-auto size-10 text-valid" />
        <h2 className="mt-3 text-xl font-semibold">Thank you, your message was sent</h2>
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">
          We&apos;ll reply in the app: you&apos;ll get a notification, and the reply
          shows under My messages.
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Button asChild size="lg">
            <Link href={profileRoutes.messages}>My messages</Link>
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={() => {
              setSubject("");
              setMessage("");
              setSent(false);
            }}
          >
            Send another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <p className="flex items-start gap-3 rounded-xl border-l-2 border-l-info bg-info-soft/60 px-4 py-3 text-[0.9375rem] text-info-strong">
        <Flag aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          Spotted a mistake in a lesson, key point, term or quiz question? Tap
          <strong> Report</strong> on that card instead: it tells us exactly where it is.
        </span>
      </p>

      <form onSubmit={submit} className="surface grid gap-5 p-4 md:p-5" noValidate>
        <Field id="contact-topic" label="Topic">
          <select
            id="contact-topic"
            name="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value as FeedbackTopic)}
            className={cn(selectClass, "h-12")}
          >
            {FEEDBACK_TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id="contact-subject" label="Subject">
          <Input
            id="contact-subject"
            name="subject"
            value={subject}
            maxLength={SUBJECT_MAX}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={topic === "feature" ? "e.g. Audio for lessons" : "A few words"}
            className="h-12 text-base md:text-base"
            required
          />
        </Field>

        <Field
          id="contact-message"
          label="Message"
          hint={
            <span className="flex justify-between gap-3">
              <span>{tooShort ? `At least ${MESSAGE_MIN} characters.` : "Tell us as much as you like."}</span>
              <span className={cn("tabular-nums", length > MESSAGE_MAX && "text-invalid-strong")}>
                {length} / {MESSAGE_MAX}
              </span>
            </span>
          }
        >
          <textarea
            id="contact-message"
            name="message"
            rows={6}
            value={message}
            maxLength={MESSAGE_MAX + 200}
            onChange={(e) => setMessage(e.target.value)}
            aria-describedby="contact-message-hint"
            aria-invalid={tooShort || length > MESSAGE_MAX ? true : undefined}
            className={textareaClass}
            required
          />
        </Field>

        <div className="grid gap-2">
          <p className="text-sm font-medium text-heading">
            Screenshot <span className="font-normal text-muted-foreground">(optional)</span>
          </p>
          <input
            ref={fileInput}
            type="file"
            accept={SCREENSHOT_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {preview ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
              <img src={preview} alt="Chosen screenshot" className="h-20 w-auto max-w-40 rounded-lg border border-border object-cover" />
              <Button type="button" variant="ghost" onClick={clearFile} disabled={pending}>
                <X aria-hidden />
                Remove
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="justify-self-start"
              onClick={() => fileInput.current?.click()}
              disabled={pending}
            >
              <ImagePlus aria-hidden />
              Add a screenshot
            </Button>
          )}
          <p className="text-xs text-muted-foreground">An image up to 2 MB. Only the StudyHub team can see it.</p>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-invalid-strong">
            {error}
          </p>
        ) : null}

        <div className="grid gap-2">
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Sending…" : "Send message"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            We reply in the app. Up to {MESSAGES_PER_DAY} messages a day. Sent from {email}.
          </p>
        </div>
      </form>
    </div>
  );
}

/** "Prefer email?" under the form. */
export function PreferEmail({ address }: { address: string }) {
  return (
    <p className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[0.9375rem] text-muted-foreground">
      <Mail aria-hidden className="size-4" />
      Prefer email?
      <a href={`mailto:${address}`} className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline [overflow-wrap:anywhere]">
        {address}
      </a>
    </p>
  );
}
