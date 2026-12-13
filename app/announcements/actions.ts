"use server";

import { getCurrentUser } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

export type Announcement = {
  id: string;
  title: string;
  message: string;
  link: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The oldest live announcement for this user that they haven't seen.
 * Row-level security already limits rows to live ones for the user's
 * audience; the same checks run here too, because admins can read every
 * announcement.
 */
export async function getNextAnnouncement(): Promise<Announcement | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("announcements")
    .select("id, title, message, link, audience, starts_at, ends_at")
    .lte("starts_at", now)
    .or(`ends_at.is.null,ends_at.gt.${now}`)
    .order("starts_at", { ascending: true })
    .limit(20);
  if (error || !data?.length) return null;

  const isStaff = user.role === "reviewer" || user.role === "admin";
  const forMe = data.filter(
    (a) =>
      a.audience === "everyone" ||
      (a.audience === "reviewers" && isStaff) ||
      a.audience === user.goal,
  );
  if (!forMe.length) return null;

  const { data: reads } = await supabase
    .from("announcement_reads")
    .select("announcement_id")
    .eq("user_id", user.id)
    .in(
      "announcement_id",
      forMe.map((a) => a.id),
    );
  const seen = new Set((reads ?? []).map((r) => String(r.announcement_id)));
  const next = forMe.find((a) => !seen.has(String(a.id)));
  if (!next) return null;

  const link = typeof next.link === "string" ? next.link : null;
  return {
    id: String(next.id),
    title: String(next.title),
    message: String(next.message),
    // The table only allows app paths and https:// addresses; check again.
    link: link && (/^\/(?!\/)/.test(link) || link.startsWith("https://")) ? link : null,
  };
}

/** Records that the user has seen an announcement, so it shows only once. */
export async function markAnnouncementRead(id: string): Promise<void> {
  if (typeof id !== "string" || !UUID.test(id)) return;
  const user = await getCurrentUser();
  if (!user) return;
  const supabase = await createClient();
  // A duplicate (already seen) is fine.
  await supabase.from("announcement_reads").insert({ announcement_id: id });
}
