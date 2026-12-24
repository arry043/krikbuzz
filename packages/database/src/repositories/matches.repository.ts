import type { DbClient } from "../transactions";

export async function findMatchById(db: DbClient, matchId: string) {
  return db.match.findUnique({
    where: { id: matchId },
  });
}

export async function findMatchStateWithCycle(db: DbClient, matchId: string) {
  return db.matchState.findUnique({
    where: { match_id: matchId },
    include: {
      ref_match_id: true,
      ref_cycle_id: {
        include: {
          ref_team_a: true,
          ref_team_b: true,
        },
      },
    },
  });
}

export async function listMatches(db: DbClient) {
  return db.match.findMany({
    orderBy: { created_at: "asc" },
    include: {
      via_MatchState_match_id: true,
    },
  });
}
