import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { MAX_FRIENDS, MAX_PENDING_REQUESTS, REREQUEST_AFTER_DAYS } from "./settings";

/*
 * Friends and blocks. Every function takes the admin client and the id of
 * a user the caller already checked with getCurrentUser(); every query is
 * scoped to that user. The database triggers notify people of requests and
 * acceptances.
 */

type Db = SupabaseClient;
export type Result = { ok: true; message?: string } | { ok: false; message: string };

export type Person = { id: string; name: string; username: string; avatarUrl: string | null };

type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  responded_at: string | null;
};

const PERSON = "id, display_name, username, avatar_url";

function person(p: { id: string; display_name: string | null; username: string | null; avatar_url: string | null }): Person {
  return {
    id: p.id,
    name: p.display_name?.trim() || `@${p.username}`,
    username: p.username ?? "",
    avatarUrl: p.avatar_url,
  };
}

export async function findPerson(db: Db, username: string): Promise<Person | null> {
  const clean = username.trim().replace(/^@/, "");
  if (!clean || clean.length > 40) return null;
  const escaped = clean.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await db
    .from("profiles")
    .select(`${PERSON}, suspended_at`)
    .ilike("username", escaped)
    .limit(1)
    .maybeSingle();
  if (!data || data.suspended_at) return null;
  return person(data);
}

export async function isBlockedBetween(db: Db, a: string, b: string): Promise<boolean> {
  const { data, error } = await db.rpc("is_blocked_between", { p_a: a, p_b: b });
  if (error) return false; // Migration not run: nobody is blocked.
  return data === true;
}

async function pairRow(db: Db, a: string, b: string): Promise<FriendshipRow | null> {
  const { data } = await db
    .from("friendships")
    .select("id, requester_id, addressee_id, status, created_at, responded_at")
    .or(`and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`)
    .limit(1)
    .maybeSingle();
  return (data as FriendshipRow | null) ?? null;
}

async function friendCount(db: Db, userId: string): Promise<number> {
  const { count } = await db
    .from("friendships")
    .select("id", { count: "exact", head: true })
    .eq("status", "accepted")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
  return count ?? 0;
}

/** Sends a request (or accepts theirs, if they already asked). */
export async function sendFriendRequest(db: Db, me: string, username: string): Promise<Result> {
  const other = await findPerson(db, username);
  if (!other) return { ok: false, message: "We couldn't find that username." };
  if (other.id === me) return { ok: false, message: "That's you." };
  if (await isBlockedBetween(db, me, other.id)) return { ok: false, message: "You can't add this person." };

  const row = await pairRow(db, me, other.id);
  if (row?.status === "accepted") return { ok: false, message: `You're already friends with ${other.name}.` };
  if (row?.status === "pending" && row.requester_id === me) return { ok: false, message: "Your request is waiting for an answer." };
  if (row?.status === "pending") return respondToRequest(db, me, row.id, true);
  if (row?.status === "declined" && row.requester_id === me && row.responded_at) {
    const again = new Date(row.responded_at).getTime() + REREQUEST_AFTER_DAYS * 86_400_000;
    if (Date.now() < again) return { ok: false, message: "You can't send them another request yet." };
  }

  const { count: pending } = await db
    .from("friendships")
    .select("id", { count: "exact", head: true })
    .eq("requester_id", me)
    .eq("status", "pending");
  if ((pending ?? 0) >= MAX_PENDING_REQUESTS) {
    return { ok: false, message: `You have ${MAX_PENDING_REQUESTS} requests waiting. Wait for some answers first.` };
  }
  if ((await friendCount(db, me)) >= MAX_FRIENDS) return { ok: false, message: `You can have up to ${MAX_FRIENDS} friends.` };

  const values = {
    requester_id: me,
    addressee_id: other.id,
    status: "pending",
    created_at: new Date().toISOString(),
    responded_at: null,
  };
  const { error } = row
    ? await db.from("friendships").update(values).eq("id", row.id)
    : await db.from("friendships").insert(values);
  if (error) {
    console.error("[friends] request failed", { code: error.code, message: error.message });
    return { ok: false, message: "The request wasn't sent. Please try again." };
  }
  return { ok: true, message: `Request sent to ${other.name}.` };
}

export async function respondToRequest(db: Db, me: string, requestId: string, accept: boolean): Promise<Result> {
  if (accept && (await friendCount(db, me)) >= MAX_FRIENDS) {
    return { ok: false, message: `You can have up to ${MAX_FRIENDS} friends.` };
  }
  const { data, error } = await db
    .from("friendships")
    .update({ status: accept ? "accepted" : "declined", responded_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("addressee_id", me)
    .eq("status", "pending")
    .select("id");
  if (error) return { ok: false, message: "That didn't work. Please try again." };
  if (!data || data.length === 0) return { ok: false, message: "This request is no longer waiting." };
  return { ok: true, message: accept ? "You're now friends." : "Request declined." };
}

export async function cancelRequest(db: Db, me: string, requestId: string): Promise<Result> {
  const { error } = await db
    .from("friendships")
    .delete()
    .eq("id", requestId)
    .eq("requester_id", me)
    .eq("status", "pending");
  return error ? { ok: false, message: "That didn't work. Please try again." } : { ok: true };
}

export async function removeFriend(db: Db, me: string, username: string): Promise<Result> {
  const other = await findPerson(db, username);
  if (!other) return { ok: false, message: "We couldn't find that username." };
  const row = await pairRow(db, me, other.id);
  if (!row || row.status !== "accepted") return { ok: false, message: "You aren't friends." };
  const { error } = await db.from("friendships").delete().eq("id", row.id);
  return error ? { ok: false, message: "That didn't work. Please try again." } : { ok: true };
}

/** Blocks someone: ends any friendship or request between you. */
export async function blockUser(db: Db, me: string, username: string): Promise<Result> {
  const other = await findPerson(db, username);
  if (!other || other.id === me) return { ok: false, message: "We couldn't find that username." };
  const { error } = await db
    .from("blocks")
    .upsert({ blocker_id: me, blocked_id: other.id }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true });
  if (error) return { ok: false, message: "That didn't work. Please try again." };
  const row = await pairRow(db, me, other.id);
  if (row) await db.from("friendships").delete().eq("id", row.id);
  return { ok: true, message: `${other.name} is blocked.` };
}

export async function unblockUser(db: Db, me: string, username: string): Promise<Result> {
  const other = await findPerson(db, username);
  if (!other) return { ok: false, message: "We couldn't find that username." };
  const { error } = await db.from("blocks").delete().eq("blocker_id", me).eq("blocked_id", other.id);
  return error ? { ok: false, message: "That didn't work. Please try again." } : { ok: true };
}

export type FriendsOverview = {
  friends: Person[];
  incoming: (Person & { requestId: string; at: string })[];
  outgoing: (Person & { requestId: string; at: string })[];
  blocked: Person[];
};

/** Everything for Profile → Friends (admin client: it reads the other people's public fields). */
export async function friendsOverview(db: Db, me: string): Promise<FriendsOverview> {
  const [rows, blocks] = await Promise.all([
    db
      .from("friendships")
      .select("id, requester_id, addressee_id, status, created_at, responded_at")
      .or(`requester_id.eq.${me},addressee_id.eq.${me}`)
      .in("status", ["pending", "accepted"])
      .limit(MAX_FRIENDS + MAX_PENDING_REQUESTS * 10),
    db.from("blocks").select("blocked_id").eq("blocker_id", me),
  ]);
  if (rows.error) throw new Error(`Could not read friends: ${rows.error.message}`);
  const list = (rows.data ?? []) as FriendshipRow[];
  const other = (r: FriendshipRow) => (r.requester_id === me ? r.addressee_id : r.requester_id);
  const ids = [...new Set([...list.map(other), ...(blocks.data ?? []).map((b) => b.blocked_id as string)])];
  const people = new Map<string, Person>();
  if (ids.length > 0) {
    const { data } = await db.from("profiles").select(PERSON).in("id", ids);
    for (const p of data ?? []) people.set(p.id, person(p));
  }
  const withPerson = (r: FriendshipRow) => {
    const p = people.get(other(r));
    return p ? [{ ...p, requestId: r.id, at: r.created_at }] : [];
  };
  const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
  return {
    friends: list.filter((r) => r.status === "accepted").flatMap((r) => (people.has(other(r)) ? [people.get(other(r))!] : [])).sort(byName),
    incoming: list.filter((r) => r.status === "pending" && r.addressee_id === me).flatMap(withPerson),
    outgoing: list.filter((r) => r.status === "pending" && r.requester_id === me).flatMap(withPerson),
    blocked: (blocks.data ?? []).flatMap((b) => (people.has(b.blocked_id) ? [people.get(b.blocked_id)!] : [])).sort(byName),
  };
}
