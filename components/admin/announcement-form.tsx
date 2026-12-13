"use client";

import { Eye, LoaderCircle, Trash2 } from "lucide-react";
import { useId, useState, useSyncExternalStore, useTransition } from "react";

import {
  deleteAnnouncement,
  saveAnnouncement,
  type AnnouncementInput,
} from "@/app/admin/announcements/actions";
import { AnnouncementCard } from "@/components/announcements/announcement-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUDIENCES, type Audience } from "@/lib/admin/announcements";

import { Field, selectClass, textareaClass } from "./admin-ui";
import { ConfirmDialog } from "./confirm-dialog";

/** ISO → the value a datetime-local input wants, in this browser's time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A datetime-local value (this browser's time zone) → ISO. */
function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const subscribe = () => () => {};

/**
 * Create or edit an announcement, with a live preview. Times are typed in
 * the admin's own time zone and sent as ISO, so the form renders in the
 * browser only (the server doesn't know the device's time zone).
 */
export function AnnouncementForm({
  initial,
}: {
  initial?: {
    id: string;
    title: string;
    message: string;
    link: string | null;
    audience: Audience;
    startsAt: string;
    endsAt: string | null;
  };
}) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  if (!mounted) {
    return (
      <p className="text-muted-foreground" role="status">
        Loading the form…
      </p>
    );
  }
  return <FormBody initial={initial} />;
}

function FormBody({ initial }: { initial?: Parameters<typeof AnnouncementForm>[0]["initial"] }) {
  const uid = useId();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [message, setMessage] = useState(initial?.message ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [audience, setAudience] = useState<Audience>(initial?.audience ?? "everyone");
  const [startsAt, setStartsAt] = useState(() => toLocalInput(initial?.startsAt ?? new Date().toISOString()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(initial?.endsAt ?? null));
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [pending, startTransition] = useTransition();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const starts = fromLocalInput(startsAt);
    if (!starts) {
      setError("Please choose when it starts.");
      return;
    }
    const input: AnnouncementInput = {
      id: initial?.id,
      title,
      message,
      link,
      audience,
      startsAt: starts,
      endsAt: fromLocalInput(endsAt),
    };
    startTransition(async () => {
      const result = await saveAnnouncement(input);
      if (result && !result.ok) setError(result.error);
    });
  };

  const previewData = {
    id: "preview",
    title: title.trim() || "Your title",
    message: message.trim() || "Your message appears here.",
    link: link.trim() || null,
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
      <form onSubmit={submit} className="surface grid gap-4 p-4 md:p-5">
        <Field id={`${uid}-title`} label="Title">
          <Input id={`${uid}-title`} value={title} maxLength={120} required onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field id={`${uid}-message`} label="Message" hint={`${message.trim().length} / 1000`}>
          <textarea
            id={`${uid}-message`}
            value={message}
            rows={5}
            required
            maxLength={1000}
            onChange={(e) => setMessage(e.target.value)}
            aria-describedby={`${uid}-message-hint`}
            className={textareaClass}
          />
        </Field>
        <Field id={`${uid}-link`} label="Link (optional)" hint="An app path such as /learn, or an https:// address. Shown as “Learn more”.">
          <Input
            id={`${uid}-link`}
            value={link}
            maxLength={300}
            placeholder="/learn"
            onChange={(e) => setLink(e.target.value)}
            aria-describedby={`${uid}-link-hint`}
          />
        </Field>
        <Field id={`${uid}-audience`} label="Who sees it">
          <select
            id={`${uid}-audience`}
            value={audience}
            onChange={(e) => setAudience(e.target.value as Audience)}
            className={selectClass}
          >
            {AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${uid}-starts`} label="Starts" hint={`Your time (${zone})`}>
            <Input
              id={`${uid}-starts`}
              type="datetime-local"
              value={startsAt}
              required
              onChange={(e) => setStartsAt(e.target.value)}
              aria-describedby={`${uid}-starts-hint`}
            />
          </Field>
          <Field id={`${uid}-ends`} label="Ends (optional)" hint="Leave empty to keep it until you end it.">
            <Input
              id={`${uid}-ends`}
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              aria-describedby={`${uid}-ends-hint`}
            />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-invalid-strong">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Button type="submit" disabled={pending}>
            {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {initial ? "Save changes" : "Create announcement"}
          </Button>
          <Button type="button" variant="outline" onClick={() => setSheet(true)}>
            <Eye aria-hidden />
            Preview the sheet
          </Button>
          {initial ? (
            <ConfirmDialog
              destructive
              trigger={
                <Button type="button" variant="ghost" className="text-invalid-strong sm:ml-auto">
                  <Trash2 aria-hidden />
                  Delete
                </Button>
              }
              title="Delete this announcement?"
              description="Students who haven't seen it yet won't see it. This can't be undone."
              confirmLabel="Delete"
              onConfirm={() => deleteAnnouncement(initial.id)}
            />
          ) : null}
        </div>
      </form>

      <section aria-label="Preview" className="lg:sticky lg:top-6">
        <h2 className="mb-3 px-1 font-sans text-[0.9375rem] font-semibold text-heading">Preview</h2>
        <div className="rounded-xl border border-dashed border-border bg-muted/40 p-3 sm:p-4">
          <AnnouncementCard announcement={previewData} onDismiss={() => {}} preview />
        </div>
        <p className="mt-2 px-1 text-xs text-muted-foreground">
          Students see it once, at the bottom of the screen, never during a quiz.
        </p>
      </section>

      {sheet ? <AnnouncementCard announcement={previewData} onDismiss={() => setSheet(false)} /> : null}
    </div>
  );
}
