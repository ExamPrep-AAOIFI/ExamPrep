import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { LEAGUE_TABLE_SIZE, LEAGUE_WINNERS, leaguePoints, type LeagueCounts } from "./settings";
import { leagueWeek, type LeagueWeek } from "./week";

type Db = SupabaseClient;

export type LeagueRow = {
  userId: string;
  rank: number;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  /** ISO code for the flag, or null. */
  country: string | null;
  points: number;
  isMe: boolean;
};

type WeekRow = LeagueCounts & {
  user_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  /** Missing until migration 20261228000000 is run. */
  country?: string | null;
};

const nameOf = (r: { display_name: string | null; username: string | null }) =>
  r.display_name?.trim() || (r.username ? `@${r.username}` : "Student");

/**
 * The ranked table for a week. Ties share a rank (1, 2, 2, 4); within a
 * tie, alphabetical. Students with 0 points are left out. `meId` marks the
 * caller's row (hidden students see only their own row in the table).
 */
export async function leagueTable(db: Db, week: LeagueWeek, meId: string | null): Promise<LeagueRow[]> {
  const { data, error } = await db.rpc("league_week", { p_from: week.from.toISOString(), p_to: week.to.toISOString() });
  if (error) throw new Error(`Could not read the league: ${error.message}`);
  const rows = ((data ?? []) as WeekRow[])
    .map((r) => ({ r, points: leaguePoints(r) }))
    .filter((x) => x.points > 0)
    .sort((a, b) => b.points - a.points || nameOf(a.r).localeCompare(nameOf(b.r)));
  let rank = 0;
  return rows.map((x, i) => {
    if (i === 0 || x.points !== rows[i - 1].points) rank = i + 1;
    return {
      userId: x.r.user_id,
      rank,
      name: nameOf(x.r),
      username: x.r.username,
      avatarUrl: x.r.avatar_url,
      country: x.r.country ?? null,
      points: x.points,
      isMe: x.r.user_id === meId,
    };
  });
}

export type League = {
  week: LeagueWeek;
  top: LeagueRow[];
  me: LeagueRow | null;
  total: number;
  winners: {
    place: number;
    name: string;
    username: string | null;
    avatarUrl: string | null;
    country: string | null;
    points: number;
    userId: string;
  }[];
};

/** This week's table (top rows plus my own row) and last week's winners. */
export async function getLeague(db: Db, meId: string, admin: Db | null): Promise<League> {
  const week = leagueWeek();
  const last = leagueWeek(Date.now(), 1);
  if (admin) await saveWinners(admin, last).catch((error) => console.error("[league] winners failed", { error }));
  const [table, { data: winners }] = await Promise.all([
    leagueTable(db, week, meId),
    db.rpc("league_winners_for", { p_week: last.start }),
  ]);
  return {
    week,
    top: table.slice(0, LEAGUE_TABLE_SIZE),
    me: table.find((r) => r.isMe) ?? null,
    total: table.length,
    winners: (
      (winners ?? []) as {
        place: number;
        user_id: string;
        display_name: string | null;
        username: string | null;
        avatar_url: string | null;
        country?: string | null;
        points: number;
      }[]
    ).map((w) => ({
      place: w.place,
      userId: w.user_id,
      name: nameOf(w),
      username: w.username,
      avatarUrl: w.avatar_url,
      country: w.country ?? null,
      points: w.points,
    })),
  };
}

/**
 * Keeps a finished week's top 3 (students who hide from the league are
 * left out). Safe to call again: a week already saved is left as it is.
 * Called by the Monday cron run and when the league page opens.
 */
export async function saveWinners(admin: Db, week: LeagueWeek): Promise<void> {
  if (week.to.getTime() > Date.now()) return;
  const { count } = await admin.from("league_winners").select("place", { count: "exact", head: true }).eq("week_start", week.start);
  const { data: existing } = await admin.from("league_winners").select("place").eq("week_start", week.start).limit(1);
  if ((count ?? 0) > 0 || (existing ?? []).length > 0) return;
  const table = await leagueTable(admin, week, null);
  const rows = table.slice(0, LEAGUE_WINNERS).map((r, i) => ({ week_start: week.start, place: i + 1, user_id: r.userId, points: r.points }));
  if (rows.length === 0) return;
  const { error } = await admin.from("league_winners").insert(rows);
  // 23505: another request saved the week first.
  if (error && error.code !== "23505") throw new Error(error.message);
}
