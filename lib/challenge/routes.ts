/** Challenge URLs, in one place (safe for server and browser code). */
export const challengeRoutes = {
  home: "/challenge",
  daily: "/challenge/daily",
  speed: "/challenge/speed",
  duel: "/challenge/duel",
  team: "/challenge/team",
  mine: "/challenge/mine",
  run: (id: string) => `/challenge/run/${id}`,
  runResults: (id: string) => `/challenge/run/${id}/results`,
  match: (id: string) => `/challenge/match/${id}`,
};
