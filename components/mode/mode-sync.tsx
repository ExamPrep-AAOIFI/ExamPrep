import { getCurrentUser } from "@/lib/auth/profile";
import { modeFromGoal } from "@/lib/mode";

import { ModeCookie } from "./mode-cookie";

/** Keeps the mode cookie in step with the signed-in user's goal (signed out = normal). */
export async function ModeSync() {
  const user = await getCurrentUser().catch(() => null);
  return <ModeCookie mode={modeFromGoal(user?.goal)} />;
}
