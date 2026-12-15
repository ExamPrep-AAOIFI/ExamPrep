"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAdmin } from "@/lib/admin/auth";
import { AUDIENCES, type Audience } from "@/lib/admin/announcements";
import { UUID } from "@/lib/admin/data";
import { adminRoutes } from "@/lib/admin/routes";
import { safeNextPath } from "@/lib/safe-path";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Announcements (admins only). Written with the admin's own session: the
 * announcements policies allow admins only, and a trigger logs every
 * create, change and delete in admin_activity.
 */

export type AnnouncementInput = {
  id?: string;
  title: string;
  message: string;
  link: string;
  audience: Audience;
  /** ISO times, converted from the admin's own time zone in the browser. */
  startsAt: string;
  endsAt: string | null;
};

export type AnnouncementResult = { ok: false; error: string };

function revalidateAnnouncements(id?: string) {
  revalidatePath(adminRoutes.home);
  revalidatePath(adminRoutes.announcements);
  if (id) revalidatePath(adminRoutes.announcement(id));
  revalidatePath("/admin/activity");
}

function check(input: AnnouncementInput): string | null {
  const title = input.title?.trim() ?? "";
  const message = input.message?.trim() ?? "";
  const link = input.link?.trim() ?? "";
  if (title.length < 1 || title.length > 120) return "Please write a title (up to 120 characters).";
  if (message.length < 1 || message.length > 1000) return "Please write a message (up to 1000 characters).";
  if (link && (link.length > 300 || !(link.startsWith("https://") || safeNextPath(link, "") === link))) {
    return "The link must be an app path (like /learn) or start with https://.";
  }
  if (!AUDIENCES.some((a) => a.value === input.audience)) return "Please choose who should see it.";
  const starts = Date.parse(input.startsAt);
  if (Number.isNaN(starts)) return "Please choose when it starts.";
  if (input.endsAt) {
    const ends = Date.parse(input.endsAt);
    if (Number.isNaN(ends)) return "Please choose a valid end time.";
    if (ends <= starts) return "The end must be after the start.";
  }
  return null;
}

export async function saveAnnouncement(input: AnnouncementInput): Promise<AnnouncementResult> {
  if (!getSupabaseEnv()) return { ok: false, error: "Supabase is not set up." };
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Only admins can change announcements." };
  const problem = check(input);
  if (problem) return { ok: false, error: problem };
  if (input.id && !UUID.test(input.id)) return { ok: false, error: "That announcement could not be found." };

  const row = {
    title: input.title.trim(),
    message: input.message.trim(),
    link: input.link.trim() || null,
    audience: input.audience,
    starts_at: new Date(input.startsAt).toISOString(),
    ends_at: input.endsAt ? new Date(input.endsAt).toISOString() : null,
  };
  const supabase = await createClient();
  const { data, error } = input.id
    ? await supabase.from("announcements").update(row).eq("id", input.id).select("id")
    : await supabase.from("announcements").insert(row).select("id");
  if (error || !data?.length) {
    console.error("[admin] announcement save failed", { code: error?.code, message: error?.message ?? "no row" });
    return { ok: false, error: "Could not save. Please try again." };
  }
  revalidateAnnouncements(String(data[0].id));
  redirect(adminRoutes.announcements);
}

export async function deleteAnnouncement(id: string): Promise<AnnouncementResult> {
  if (!getSupabaseEnv()) return { ok: false, error: "Supabase is not set up." };
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Only admins can change announcements." };
  if (!UUID.test(id)) return { ok: false, error: "That announcement could not be found." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("announcements").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    console.error("[admin] announcement delete failed", { code: error?.code, message: error?.message ?? "no row" });
    return { ok: false, error: "Could not delete. Please try again." };
  }
  revalidateAnnouncements(id);
  redirect(adminRoutes.announcements);
}
