import "server-only";

import { randomBytes } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { cleanName } from "@/lib/clean-name";
import { isBlockedBetween } from "@/lib/friends/data";

import { TEAM_INVITE_CODE_BYTES, TEAM_MAX_MEMBERS, TEAM_MIN_MEMBERS, TEAM_NAME_LENGTH } from "./settings";

/*
 * Teams: a creator, up to TEAM_MAX_MEMBERS members. Members invite by
 * username (or share the invite link); invited people accept or decline;
 * anyone can leave; only the creator removes members. When the creator
 * leaves, the longest-standing member takes over (an empty team is
 * deleted). The server writes everything with the admin client after
 * getCurrentUser(); students only read their own teams (RLS).
 */

type Db = SupabaseClient;
type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

export type MemberStatus = "invited" | "member" | "declined" | "left" | "removed";

export type TeamRow = { id: string; name: string; creator_id: string; invite_code: string; created_at: string };
type MemberRow = { team_id: string; user_id: string; status: MemberStatus; created_at: string; joined_at: string | null };

export type TeamMemberView = {
  userId: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  status: "invited" | "member";
  isCreator: boolean;
  isMe: boolean;
};

export type TeamView = {
  id: string;
  name: string;
  isCreator: boolean;
  myStatus: "invited" | "member";
  /** Only for members: the invite link's code. */
  inviteCode: string | null;
  members: TeamMemberView[];
  memberCount: number;
};

export type TeamSummary = { id: string; name: string; myStatus: "invited" | "member"; isCreator: boolean; memberCount: number };

const TEAM_COLUMNS = "id, name, creator_id, invite_code, created_at";
const MEMBER_COLUMNS = "team_id, user_id, status, created_at, joined_at";

export function cleanTeamName(name: string): string {
  return cleanName(name);
}

export function checkTeamName(name: string): string | null {
  const n = cleanTeamName(name);
  if (n.length < TEAM_NAME_LENGTH.min || n.length > TEAM_NAME_LENGTH.max) {
    return `Use ${TEAM_NAME_LENGTH.min}–${TEAM_NAME_LENGTH.max} characters.`;
  }
  return null;
}

/** Team names are unique ignoring case. */
export async function findTeamByName(db: Db, name: string): Promise<{ id: string; name: string } | null> {
  const clean = cleanTeamName(name);
  if (!clean) return null;
  const escaped = clean.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await db.from("teams").select("id, name").ilike("name", escaped).limit(1).maybeSingle();
  return (data as { id: string; name: string } | null) ?? null;
}

async function readTeam(db: Db, teamId: string): Promise<TeamRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return null;
  const { data } = await db.from("teams").select(TEAM_COLUMNS).eq("id", teamId).maybeSingle();
  return (data as TeamRow | null) ?? null;
}

async function readMembers(db: Db, teamId: string): Promise<MemberRow[]> {
  const { data, error } = await db.from("team_members").select(MEMBER_COLUMNS).eq("team_id", teamId);
  if (error) throw new Error(`Could not read the team: ${error.message}`);
  return (data ?? []) as MemberRow[];
}

const active = (rows: MemberRow[]) => rows.filter((m) => m.status === "member" || m.status === "invited");
const members = (rows: MemberRow[]) => rows.filter((m) => m.status === "member");

export async function listMyTeams(db: Db, userId: string): Promise<TeamSummary[]> {
  const { data } = await db.from("team_members").select(MEMBER_COLUMNS).eq("user_id", userId).in("status", ["member", "invited"]);
  const mine = (data ?? []) as MemberRow[];
  if (mine.length === 0) return [];
  const ids = mine.map((m) => m.team_id);
  const [{ data: teams }, { data: all }] = await Promise.all([
    db.from("teams").select(TEAM_COLUMNS).in("id", ids),
    db.from("team_members").select("team_id, status").in("team_id", ids).eq("status", "member"),
  ]);
  const counts = new Map<string, number>();
  for (const r of (all ?? []) as { team_id: string }[]) counts.set(r.team_id, (counts.get(r.team_id) ?? 0) + 1);
  return ((teams ?? []) as TeamRow[])
    .map((t) => {
      const me = mine.find((m) => m.team_id === t.id)!;
      return {
        id: t.id,
        name: t.name,
        myStatus: me.status as "invited" | "member",
        isCreator: t.creator_id === userId,
        memberCount: counts.get(t.id) ?? 0,
      };
    })
    .sort((a, b) => (a.myStatus === b.myStatus ? a.name.localeCompare(b.name) : a.myStatus === "invited" ? -1 : 1));
}

export async function getTeam(db: Db, userId: string, teamId: string): Promise<TeamView | null> {
  const team = await readTeam(db, teamId);
  if (!team) return null;
  const rows = active(await readMembers(db, team.id));
  const me = rows.find((m) => m.user_id === userId);
  if (!me) return null;
  const { data: profiles } = await db
    .from("profiles")
    .select("id, display_name, username, avatar_url")
    .in("id", rows.map((m) => m.user_id));
  const byId = new Map(
    ((profiles ?? []) as { id: string; display_name: string | null; username: string | null; avatar_url: string | null }[]).map((p) => [
      p.id,
      p,
    ]),
  );
  const view: TeamMemberView[] = rows
    .map((m) => {
      const p = byId.get(m.user_id);
      return {
        userId: m.user_id,
        name: p?.display_name?.trim() || (p?.username ? `@${p.username}` : "Player"),
        username: p?.username ?? null,
        avatarUrl: p?.avatar_url ?? null,
        status: m.status as "invited" | "member",
        isCreator: m.user_id === team.creator_id,
        isMe: m.user_id === userId,
      };
    })
    .sort((a, b) => Number(b.isCreator) - Number(a.isCreator) || a.status.localeCompare(b.status) || a.name.localeCompare(b.name));
  return {
    id: team.id,
    name: team.name,
    isCreator: team.creator_id === userId,
    myStatus: me.status as "invited" | "member",
    inviteCode: me.status === "member" ? team.invite_code : null,
    members: view,
    memberCount: members(rows).length,
  };
}

/** The team an invite link points to (name only, for the join page). */
export async function teamForCode(db: Db, code: string): Promise<{ id: string; name: string } | null> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(code)) return null;
  const { data } = await db.from("teams").select("id, name").eq("invite_code", code).maybeSingle();
  return (data as { id: string; name: string } | null) ?? null;
}

export async function createTeam(db: Db, userId: string, name: string): Promise<Result<{ teamId: string }>> {
  const problem = checkTeamName(name);
  if (problem) return { ok: false, message: problem };
  const clean = cleanTeamName(name);
  if (await findTeamByName(db, clean)) return { ok: false, message: "That team name is taken. Try another." };
  const { data, error } = await db
    .from("teams")
    .insert({ name: clean, creator_id: userId, invite_code: randomBytes(TEAM_INVITE_CODE_BYTES).toString("base64url") })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, message: "That team name is taken. Try another." };
    console.error("[teams] create failed", { code: error?.code, message: error?.message });
    return { ok: false, message: "The team could not be created. Please try again." };
  }
  const { error: memberError } = await db
    .from("team_members")
    .insert({ team_id: data.id, user_id: userId, status: "member", joined_at: new Date().toISOString() });
  if (memberError) {
    await db.from("teams").delete().eq("id", data.id);
    return { ok: false, message: "The team could not be created. Please try again." };
  }
  return { ok: true, teamId: data.id };
}

/** A member invites someone by username. Invites count towards the size limit. */
export async function inviteToTeam(db: Db, userId: string, teamId: string, profileId: string): Promise<Result> {
  const team = await readTeam(db, teamId);
  if (!team) return { ok: false, message: "This team could not be found." };
  const rows = await readMembers(db, team.id);
  if (!members(rows).some((m) => m.user_id === userId)) return { ok: false, message: "Only members can invite people." };
  const existing = rows.find((m) => m.user_id === profileId);
  if (existing?.status === "member") return { ok: false, message: "They're already in the team." };
  if (await isBlockedBetween(db, userId, profileId)) return { ok: false, message: "You can't invite this person." };
  if (existing?.status === "invited") return { ok: false, message: "They've already been invited." };
  if (existing?.status === "removed" && team.creator_id !== userId) {
    return { ok: false, message: "Only the team's creator can invite them again." };
  }
  if (active(rows).length >= TEAM_MAX_MEMBERS) {
    return { ok: false, message: `A team has at most ${TEAM_MAX_MEMBERS} members, invites included.` };
  }
  const row = { team_id: team.id, user_id: profileId, status: "invited", invited_by: userId, joined_at: null };
  const { error } = existing
    ? await db.from("team_members").update(row).eq("team_id", team.id).eq("user_id", profileId)
    : await db.from("team_members").insert(row);
  if (error) {
    console.error("[teams] invite failed", { code: error.code, message: error.message });
    return { ok: false, message: "The invite wasn't sent. Please try again." };
  }
  return { ok: true };
}

export async function respondToTeam(db: Db, userId: string, teamId: string, accept: boolean): Promise<Result> {
  const rows = await readMembers(db, teamId);
  const me = rows.find((m) => m.user_id === userId);
  if (!me || me.status !== "invited") return { ok: false, message: "This invite is no longer open." };
  if (accept && members(rows).length >= TEAM_MAX_MEMBERS) return { ok: false, message: "This team is full." };
  const { error } = await db
    .from("team_members")
    .update(accept ? { status: "member", joined_at: new Date().toISOString() } : { status: "declined" })
    .eq("team_id", teamId)
    .eq("user_id", userId)
    .eq("status", "invited");
  if (error) return { ok: false, message: "Your answer wasn't saved. Please try again." };
  return { ok: true };
}

/** The invite link: anyone signed in joins, unless they were removed or the team is full. */
export async function joinByCode(db: Db, userId: string, code: string): Promise<Result<{ teamId: string }>> {
  const team = await teamForCode(db, code);
  if (!team) return { ok: false, message: "This invite link isn't valid any more." };
  const rows = await readMembers(db, team.id);
  const existing = rows.find((m) => m.user_id === userId);
  if (existing?.status === "member") return { ok: true, teamId: team.id };
  if (existing?.status === "removed") return { ok: false, message: "You were removed from this team. Ask its creator to invite you." };
  const others = active(rows).filter((m) => m.user_id !== userId);
  if (others.length >= TEAM_MAX_MEMBERS) return { ok: false, message: "This team is full." };
  const row = { team_id: team.id, user_id: userId, status: "member", joined_at: new Date().toISOString() };
  const { error } = existing
    ? await db.from("team_members").update(row).eq("team_id", team.id).eq("user_id", userId)
    : await db.from("team_members").insert(row);
  if (error) return { ok: false, message: "You couldn't join the team. Please try again." };
  return { ok: true, teamId: team.id };
}

export async function leaveTeam(db: Db, userId: string, teamId: string): Promise<Result> {
  const team = await readTeam(db, teamId);
  if (!team) return { ok: false, message: "This team could not be found." };
  const rows = await readMembers(db, team.id);
  if (!members(rows).some((m) => m.user_id === userId)) return { ok: false, message: "You're not in this team." };
  if (team.creator_id === userId) {
    const next = members(rows)
      .filter((m) => m.user_id !== userId)
      .sort((a, b) => (a.joined_at ?? a.created_at).localeCompare(b.joined_at ?? b.created_at))[0];
    if (!next) {
      // The last member: the team goes (its past matches keep their scores).
      const { error } = await db.from("teams").delete().eq("id", team.id);
      return error ? { ok: false, message: "Please try again." } : { ok: true };
    }
    await db.from("teams").update({ creator_id: next.user_id }).eq("id", team.id);
  }
  const { error } = await db.from("team_members").update({ status: "left" }).eq("team_id", team.id).eq("user_id", userId);
  return error ? { ok: false, message: "Please try again." } : { ok: true };
}

/** The creator removes a member, or takes back an invite. */
export async function removeFromTeam(db: Db, userId: string, teamId: string, memberId: string): Promise<Result> {
  const team = await readTeam(db, teamId);
  if (!team || team.creator_id !== userId) return { ok: false, message: "Only the team's creator can remove members." };
  if (memberId === userId) return { ok: false, message: "To go, use Leave team." };
  const { data, error } = await db
    .from("team_members")
    .update({ status: "removed" })
    .eq("team_id", team.id)
    .eq("user_id", memberId)
    .in("status", ["member", "invited"])
    .select("user_id");
  if (error || !data?.length) return { ok: false, message: "They're not in this team." };
  return { ok: true };
}

/** Teams the user created that are big enough to challenge another team. */
export async function teamsICanLead(db: Db, userId: string): Promise<{ id: string; name: string; memberCount: number }[]> {
  return (await listMyTeams(db, userId))
    .filter((t) => t.isCreator && t.myStatus === "member")
    .map((t) => ({ id: t.id, name: t.name, memberCount: t.memberCount }))
    .filter((t) => t.memberCount >= TEAM_MIN_MEMBERS);
}
