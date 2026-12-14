import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { findPerson, isBlockedBetween, type Person, type Result } from "@/lib/friends/data";
import { addDays, isValidTimeZone, summariseStreaks, todayIn, type ActivityDay } from "@/lib/profile/dates";

import { NUDGE_EVERY_HOURS, PARTNER_PATH, PARTNER_WEEK_DAYS } from "./settings";

/*
 * Study partners: one friend at a time who sees your week and can nudge you.
 * Every function takes the admin client and the id of a user the caller
 * already checked with getCurrentUser(); every query is scoped to that user.
 * A partnership ends by itself when the friendship ends or either blocks
 * the other.
 */

type Db = SupabaseClient;

type Row = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
  created_at: string;
  requester_nudged_at: string | null;
  addressee_nudged_at: string | null;
};

const ROW = "id, requester_id, addressee_id, status, created_at, requester_nudged_at, addressee_nudged_at";

export type WeekDay = { day: string; minutes: number; goal: number };
export type PersonWeek = { days: WeekDay[]; streak: number; studiedDays: number; minutes: number };

export type PartnerState =
  | { kind: "none" }
  | { kind: "incoming"; id: string; person: Person }
  | { kind: "outgoing"; id: string; person: Person }
  | {
      kind: "partner";
      id: string;
      person: Person;
      mine: PersonWeek;
      theirs: PersonWeek;
      /** When I may nudge again (ISO), or null if I may now. */
      nextNudgeAt: string | null;
    };

async function myRow(db: Db, me: string): Promise<Row | null> {
  const { data, error } = await db
    .from("study_partners")
    .select(ROW)
    .or(`requester_id.eq.${me},addressee_id.eq.${me}`)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) return null; // Migration not run.
  const rows = (data ?? []) as Row[];
  // An accepted partnership wins over requests.
  return rows.find((r) => r.status === "accepted") ?? rows.find((r) => r.addressee_id === me) ?? rows[0] ?? null;
}

async function areFriends(db: Db, a: string, b: string): Promise<boolean> {
  const { data } = await db
    .from("friendships")
    .select("id")
    .eq("status", "accepted")
    .or(`and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`)
    .limit(1)
    .maybeSingle();
  return data != null;
}

async function personById(db: Db, id: string): Promise<Person | null> {
  const { data } = await db.from("profiles").select("id, display_name, username, avatar_url, suspended_at").eq("id", id).maybeSingle();
  if (!data || data.suspended_at) return null;
  return { id: data.id, name: data.display_name?.trim() || `@${data.username}`, username: data.username ?? "", avatarUrl: data.avatar_url };
}

/** The last PARTNER_WEEK_DAYS days of study and the streak, in that person's time zone. */
async function weekOf(db: Db, userId: string): Promise<PersonWeek> {
  const { data: profile } = await db.from("profiles").select("time_zone, daily_goal_minutes").eq("id", userId).maybeSingle();
  const today = todayIn(isValidTimeZone(profile?.time_zone) ? profile.time_zone : null);
  const { data } = await db
    .from("daily_activity")
    .select("day, minutes, goal_minutes")
    .eq("user_id", userId)
    .order("day", { ascending: false })
    .limit(400);
  const rows = (data ?? []) as ActivityDay[];
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const goal = Number(profile?.daily_goal_minutes) || 10;
  const days = Array.from({ length: PARTNER_WEEK_DAYS }, (_, i) => {
    const day = addDays(today, i - PARTNER_WEEK_DAYS + 1);
    const r = byDay.get(day);
    return { day, minutes: r?.minutes ?? 0, goal: r?.goal_minutes ?? goal };
  });
  return {
    days,
    streak: summariseStreaks(rows, today).current,
    studiedDays: days.filter((d) => d.minutes > 0).length,
    minutes: days.reduce((a, d) => a + d.minutes, 0),
  };
}

async function notify(db: Db, userId: string, type: string, title: string, body: string) {
  const { error } = await db.rpc("add_reminder_notification", { p_user: userId, p_type: type, p_title: title, p_body: body, p_link: PARTNER_PATH });
  if (error) console.error("[partners] notify failed", { code: error.code, message: error.message });
}

/** Profile → Study partner, and the Home row. Ends a partnership whose friendship is gone. */
export async function partnerState(db: Db, me: string): Promise<PartnerState> {
  const row = await myRow(db, me);
  if (!row) return { kind: "none" };
  const otherId = row.requester_id === me ? row.addressee_id : row.requester_id;
  const [person, friends, blocked] = await Promise.all([
    personById(db, otherId),
    areFriends(db, me, otherId),
    isBlockedBetween(db, me, otherId),
  ]);
  if (!person || !friends || blocked) {
    await db.from("study_partners").delete().eq("id", row.id);
    return { kind: "none" };
  }
  if (row.status === "pending") {
    return row.addressee_id === me ? { kind: "incoming", id: row.id, person } : { kind: "outgoing", id: row.id, person };
  }
  const [mine, theirs] = await Promise.all([weekOf(db, me), weekOf(db, otherId)]);
  const last = row.requester_id === me ? row.requester_nudged_at : row.addressee_nudged_at;
  const next = last ? new Date(new Date(last).getTime() + NUDGE_EVERY_HOURS * 3_600_000) : null;
  return {
    kind: "partner",
    id: row.id,
    person,
    mine,
    theirs,
    nextNudgeAt: next && next.getTime() > Date.now() ? next.toISOString() : null,
  };
}

export async function askPartner(db: Db, me: string, myName: string, username: string): Promise<Result> {
  const other = await findPerson(db, username);
  if (!other) return { ok: false, message: "We couldn't find that username." };
  if (other.id === me) return { ok: false, message: "That's you." };
  if (await isBlockedBetween(db, me, other.id)) return { ok: false, message: "You can't ask this person." };
  if (!(await areFriends(db, me, other.id))) return { ok: false, message: `Add ${other.name} as a friend first.` };
  const mineNow = await myRow(db, me);
  if (mineNow?.status === "accepted") return { ok: false, message: "You already have a study partner." };
  if (mineNow && mineNow.addressee_id === me) return { ok: false, message: "Answer the request you have first." };
  const theirs = await myRow(db, other.id);
  if (theirs?.status === "accepted") return { ok: false, message: `${other.name} already has a study partner.` };
  // Replace my own earlier request, if any.
  if (mineNow) await db.from("study_partners").delete().eq("id", mineNow.id);
  const { error } = await db.from("study_partners").insert({ requester_id: me, addressee_id: other.id });
  if (error) {
    if (error.code === "23505") return { ok: false, message: `${other.name} has already asked you. Accept their request.` };
    console.error("[partners] ask failed", { code: error.code, message: error.message });
    return { ok: false, message: "The request wasn't sent. Please try again." };
  }
  await notify(db, other.id, "partner_request", `${myName} asked you to be study partners`, "Study partners see each other's week and can nudge each other.");
  return { ok: true, message: `Request sent to ${other.name}.` };
}

export async function answerPartner(db: Db, me: string, myName: string, id: string, accept: boolean): Promise<Result> {
  const row = await myRow(db, me);
  if (!row || row.id !== id || row.addressee_id !== me || row.status !== "pending") return { ok: false, message: "This request is no longer open." };
  if (!accept) {
    await db.from("study_partners").delete().eq("id", id);
    return { ok: true };
  }
  const theirs = await myRow(db, row.requester_id);
  if (theirs && theirs.id !== id && theirs.status === "accepted") {
    await db.from("study_partners").delete().eq("id", id);
    return { ok: false, message: "They have found another study partner." };
  }
  // Drop any request I sent to someone else.
  await db.from("study_partners").delete().eq("requester_id", me).neq("id", id);
  const { error } = await db
    .from("study_partners")
    .update({ status: "accepted", responded_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending");
  if (error) return { ok: false, message: "Could not accept. Please try again." };
  await notify(db, row.requester_id, "partner_accepted", `${myName} is now your study partner`, "See each other's week and keep each other going.");
  return { ok: true };
}

/** Cancels my request or ends the partnership (no notification: it ends quietly). */
export async function endPartner(db: Db, me: string, id: string): Promise<Result> {
  const row = await myRow(db, me);
  if (!row || row.id !== id) return { ok: true };
  await db.from("study_partners").delete().eq("id", id);
  return { ok: true };
}

export async function nudgePartner(db: Db, me: string, myName: string, id: string): Promise<Result> {
  const row = await myRow(db, me);
  if (!row || row.id !== id || row.status !== "accepted") return { ok: false, message: "You don't have a study partner." };
  const mineCol = row.requester_id === me ? "requester_nudged_at" : "addressee_nudged_at";
  const last = row[mineCol];
  if (last && Date.now() < new Date(last).getTime() + NUDGE_EVERY_HOURS * 3_600_000) {
    return { ok: false, message: "You've nudged them today. Try again tomorrow." };
  }
  const otherId = row.requester_id === me ? row.addressee_id : row.requester_id;
  const { error } = await db.from("study_partners").update({ [mineCol]: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: "The nudge wasn't sent. Please try again." };
  await notify(db, otherId, "partner_nudge", `${myName} nudged you`, "A few minutes of study today? Your partner is cheering you on.");
  return { ok: true, message: "Nudge sent." };
}
