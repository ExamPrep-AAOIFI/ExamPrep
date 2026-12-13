import "server-only";

import { notFound, redirect } from "next/navigation";

import { getCurrentUser, type CurrentUser } from "@/lib/auth/profile";

import { isAdminRole, isStaffRole } from "./roles";

/*
 * Role checks for the admin area. The role always comes from profiles (via
 * getCurrentUser()). Pages call requireStaff()/requireAdmin() from a
 * component inside <Suspense>; Server Functions and route handlers call
 * getStaff()/getAdmin() and refuse when they return null. The database
 * checks the role again in every admin function and policy.
 */

/** A page for reviewers and admins: signed out → /login, students → 404. */
export async function requireStaff(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isStaffRole(user.role)) notFound();
  return user;
}

/** A page for admins only: signed out → /login, everyone else → 404. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdminRole(user.role)) notFound();
  return user;
}

/** For Server Functions: the user if they are a reviewer or admin. */
export async function getStaff(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user && isStaffRole(user.role) ? user : null;
}

/** For Server Functions: the user if they are an admin. */
export async function getAdmin(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user && isAdminRole(user.role) ? user : null;
}

export const NOT_ALLOWED = "You don't have permission to do that.";
