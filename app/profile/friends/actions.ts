"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import {
  blockUser,
  cancelRequest,
  removeFriend,
  respondToRequest,
  sendFriendRequest,
  unblockUser,
  type Result,
} from "@/lib/friends/data";
import { profileRoutes } from "@/lib/profile/routes";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/*
 * Friends: requests, answers, remove, block. Checked and written on the
 * server (admin client, scoped to the signed-in user); the triggers send
 * the in-app notifications.
 */

export type FriendState = { ok?: boolean; message?: string } | undefined;

async function run(work: (db: NonNullable<ReturnType<typeof createAdminClient>>, me: string) => Promise<Result>, username?: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  let result: Result;
  try {
    result = await work(db, user.id);
  } catch (error) {
    console.error("[friends] failed", error);
    result = { ok: false, message: "Something went wrong. Please try again." };
  }
  if (result.ok) {
    revalidatePath(profileRoutes.friends);
    revalidatePath(profileRoutes.home);
    revalidatePath("/notifications");
    if (username) revalidatePath(profileRoutes.publicProfile(username.replace(/^@/, "")));
    if (user.username) revalidatePath(profileRoutes.publicProfile(user.username));
    refresh();
  }
  return result;
}

export async function addFriendAction(_prev: FriendState, formData: FormData): Promise<FriendState> {
  const username = String(formData.get("username") ?? "").trim();
  if (!username) return { message: "Type a username." };
  return run((db, me) => sendFriendRequest(db, me, username), username);
}

export async function addFriendByUsername(username: string): Promise<Result> {
  return run((db, me) => sendFriendRequest(db, me, String(username)), username);
}

export async function respondToFriendRequest(requestId: string, accept: boolean): Promise<Result> {
  return run((db, me) => respondToRequest(db, me, String(requestId), accept === true));
}

export async function cancelFriendRequest(requestId: string): Promise<Result> {
  return run((db, me) => cancelRequest(db, me, String(requestId)));
}

export async function removeFriendAction(username: string): Promise<Result> {
  return run((db, me) => removeFriend(db, me, String(username)), username);
}

export async function blockAction(username: string): Promise<Result> {
  return run((db, me) => blockUser(db, me, String(username)), username);
}

export async function unblockAction(username: string): Promise<Result> {
  return run((db, me) => unblockUser(db, me, String(username)), username);
}
