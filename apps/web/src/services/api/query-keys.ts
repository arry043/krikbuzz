export const queryKeys = {
  health: {
    all: ["health"] as const,
    connectivity: () => [...queryKeys.health.all, "connectivity"] as const,
  },
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
  },
  matches: {
    all: ["matches"] as const,
    list: () => [...queryKeys.matches.all, "list"] as const,
    detail: (matchId: string) => [...queryKeys.matches.all, matchId] as const,
    snapshot: (matchId: string, cycleId?: number) =>
      [...queryKeys.matches.detail(matchId), "snapshot", cycleId ?? "active"] as const,
    balls: (matchId: string, since: number) =>
      [...queryKeys.matches.detail(matchId), "balls", since] as const,
    scorecard: (matchId: string, cycleId?: number) =>
      [...queryKeys.matches.detail(matchId), "scorecard", cycleId ?? "active"] as const,
    commentary: (matchId: string, cycleId?: number) =>
      [...queryKeys.matches.detail(matchId), "commentary", cycleId ?? "active"] as const,
    leaderboard: (matchId: string, scope: "cycle" | "all", cycleId?: number | null) =>
      [...queryKeys.matches.detail(matchId), "leaderboard", scope, cycleId ?? "active"] as const,
    myPredictions: (matchId: string, cycleId?: number) =>
      [...queryKeys.matches.detail(matchId), "predictions", "me", cycleId ?? "active"] as const,
    chat: (matchId: string) => [...queryKeys.matches.detail(matchId), "chat"] as const,
  },
} as const;
