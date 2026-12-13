"use client";

import { useEffect, useRef, useState } from "react";

import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/client";

/**
 * Joins a private Realtime channel ("match:<id>" or "user:<id>"). Calls
 * `onEvent` for every broadcast (they carry no answers: the caller re-reads
 * the state from the server) and, with `presenceKey`, shares presence and
 * returns who is online. `connected` is false until the channel is joined,
 * so callers can poll more often without Realtime.
 */
export function useLiveChannel(
  topic: string | null,
  onEvent: () => void,
  presenceKey?: string,
): { connected: boolean; online: Set<string> } {
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState<Set<string>>(() => new Set());
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!topic || !getSupabaseEnv()) return;
    const supabase = createClient();
    let cancelled = false;
    const channel = supabase.channel(topic, {
      config: { private: true, ...(presenceKey ? { presence: { key: presenceKey } } : {}) },
    });
    channel.on("broadcast", { event: "*" }, () => handler.current());
    if (presenceKey) {
      channel.on("presence", { event: "sync" }, () => {
        setOnline(new Set(Object.keys(channel.presenceState())));
      });
    }
    // Private channels need the user's token before joining.
    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return;
      channel.subscribe((status) => {
        if (cancelled) return;
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED" && presenceKey) void channel.track({ at: Date.now() });
      });
    });
    return () => {
      cancelled = true;
      setConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [topic, presenceKey]);

  return { connected, online };
}
