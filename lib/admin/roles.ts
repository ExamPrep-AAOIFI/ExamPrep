import type { Role } from "@/lib/auth/profile-types";

/** Role helpers shared by server and browser code (UI only; the server decides). */
export function isStaffRole(role: Role | null | undefined): boolean {
  return role === "reviewer" || role === "admin";
}

export function isAdminRole(role: Role | null | undefined): boolean {
  return role === "admin";
}

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  reviewer: "Reviewer",
  admin: "Admin",
};
