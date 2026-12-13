"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { useLiveChannel } from "./use-live-channel";

/** Refreshes the page when a duel invite arrives (Realtime "user:<id>"). */
export function InviteListener({ userId }: { userId: string }) {
  const router = useRouter();
  const onInvite = useCallback(() => router.refresh(), [router]);
  useLiveChannel(`user:${userId}`, onInvite);
  return null;
}
