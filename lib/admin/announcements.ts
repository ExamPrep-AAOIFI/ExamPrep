/** Announcement options shared by server and browser code. */

export const AUDIENCES = [
  { value: "everyone", label: "Everyone" },
  { value: "cpss", label: "Preparing for the CPSS exam" },
  { value: "learn", label: "Learning for knowledge" },
  { value: "reviewers", label: "Reviewers and admins" },
] as const;

export type Audience = (typeof AUDIENCES)[number]["value"];

export function announcementState(a: { startsAt: string; endsAt: string | null }, now = Date.now()) {
  if (Date.parse(a.startsAt) > now) return "scheduled" as const;
  if (a.endsAt && Date.parse(a.endsAt) <= now) return "ended" as const;
  return "live" as const;
}
