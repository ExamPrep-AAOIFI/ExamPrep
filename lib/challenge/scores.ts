import type { TeamKey } from "./settings";

/** Safe for server and browser code. */
export type PlayerStatus = "invited" | "joined" | "declined" | "left";

/** Team scores: the average per player, so uneven teams stay fair. Pure. */
export function teamScores(players: { team: TeamKey | null; score: number; status: PlayerStatus }[]) {
  const out: Record<TeamKey, { total: number; players: number; average: number }> = {
    a: { total: 0, players: 0, average: 0 },
    b: { total: 0, players: 0, average: 0 },
  };
  for (const p of players) {
    if (!p.team || (p.status !== "joined" && p.status !== "left")) continue;
    out[p.team].total += p.score;
    out[p.team].players += 1;
  }
  for (const t of ["a", "b"] as const) out[t].average = out[t].players ? Math.round((out[t].total / out[t].players) * 10) / 10 : 0;
  return out;
}
