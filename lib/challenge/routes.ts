/** Challenge URLs, in one place (safe for server and browser code). */
export const challengeRoutes = {
  home: "/challenge",
  daily: "/challenge/daily",
  speed: "/challenge/speed",
  duel: "/challenge/duel",
  teams: "/challenge/teams",
  team: (id: string) => `/challenge/teams/${id}`,
  teamJoin: (code: string) => `/challenge/teams/join/${code}`,
  mine: "/challenge/mine",
  more: "/challenge/more",
  league: "/challenge/league",
  run: (id: string) => `/challenge/run/${id}`,
  runResults: (id: string) => `/challenge/run/${id}/results`,
  match: (id: string) => `/challenge/match/${id}`,
};
