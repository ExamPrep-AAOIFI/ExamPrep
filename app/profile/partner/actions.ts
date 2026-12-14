"use server";

import { after } from "next/server";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import type { Result } from "@/lib/friends/data";
import { answerPartner, askPartner, endPartner, nudgePartner } from "@/lib/partners/data";
import { profileRoutes } from "@/lib/profile/routes";
import { deliverPush } from "@/lib/push/deliver";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/*
 * Study partner: ask, answer, end, nudge. Checked and written on the server
 * (admin client, scoped to the signed-in user).
 */

type Db = NonNullable<ReturnType<typeof createAdminClient>>;

async function run(work: (db: Db, me: string, myName: string) => Promise<Result>): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  let result: Result;
  try {
    result = await work(db, user.id, user.displayName || `@${user.username}`);
  } catch (error) {
    console.error("[partners] failed", error);
    result = { ok: false, message: "Something went wrong. Please try again." };
  }
  if (result.ok) {
    after(() => deliverPush(db));
    revalidatePath(profileRoutes.partner);
    revalidatePath("/");
    refresh();
  }
  return result;
}

export async function askPartnerAction(username: string): Promise<Result> {
  if (!String(username ?? "").trim()) return { ok: false, message: "Choose a friend." };
  return run((db, me, name) => askPartner(db, me, name, String(username)));
}

export async function answerPartnerAction(id: string, accept: boolean): Promise<Result> {
  return run((db, me, name) => answerPartner(db, me, name, String(id), accept === true));
}

export async function endPartnerAction(id: string): Promise<Result> {
  return run((db, me) => endPartner(db, me, String(id)));
}

export async function nudgePartnerAction(id: string): Promise<Result> {
  return run((db, me, name) => nudgePartner(db, me, name, String(id)));
}
