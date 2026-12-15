import { isOwnAvatarUrl } from "@/lib/profile/avatar-url";
import { cn } from "@/lib/utils";

/** Colour families for initials; all pass WCAG AA in every theme. */
const TONES = [
  "bg-secondary text-secondary-foreground",
  "bg-info-soft text-info-strong",
  "bg-valid-soft text-valid-strong",
  "bg-gold-soft text-gold-strong",
  "bg-warning-soft text-warning-strong",
  "bg-note-soft text-note-strong",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

function toneFor(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

/** The profile photo, or initials in a coloured circle. */
export function Avatar({
  url,
  name,
  seed,
  size = 80,
  className,
}: {
  url: string | null;
  name: string;
  /** Picks the colour (the user's id), so it stays the same. */
  seed: string;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (url && isOwnAvatarUrl(url)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small, already-resized photo from Supabase Storage
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        style={style}
        className={cn("shrink-0 rounded-full border border-border object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: size * 0.38 }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-serif font-semibold select-none",
        toneFor(seed),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
