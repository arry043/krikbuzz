import type { Prisma } from "@prisma/client";
import { DEMO_PLAYERS } from "./players.seed";
import { DEMO_TEAMS } from "./teams.seed";

export const DEMO_MATCH_ID = "demo";
export const DEMO_CYCLE_INITIAL_ID = "30000000-0000-4000-8000-000000000001";

export async function seedDemoMatch(tx: Prisma.TransactionClient): Promise<{
  initialized: boolean;
}> {
  const india = DEMO_TEAMS[0]!;
  const australia = DEMO_TEAMS[1]!;

  await tx.match.upsert({
    where: { id: DEMO_MATCH_ID },
    update: {
      title: "India vs Australia",
      format: "T20",
    },
    create: {
      id: DEMO_MATCH_ID,
      title: "India vs Australia",
      format: "T20",
      status: "live",
    },
  });

  // Guarded initialization: never reset an already-initialized or progressed match!
  const existingState = await tx.matchState.findUnique({
    where: { match_id: DEMO_MATCH_ID },
    select: { id: true },
  });

  if (existingState) {
    return { initialized: false };
  }

  const indiaPlayers = DEMO_PLAYERS.filter((p) => p.teamId === india.id);
  const australiaPlayers = DEMO_PLAYERS.filter((p) => p.teamId === australia.id);

  const initialStriker = indiaPlayers.find((p) => p.name === "Rohit Sharma") ?? indiaPlayers[0]!;
  const initialNonStriker = indiaPlayers.find((p) => p.name === "Virat Kohli") ?? indiaPlayers[1]!;
  const initialBowler =
    australiaPlayers.find((p) => p.name === "Mitchell Starc") ?? australiaPlayers[7]!;

  const rosterPayload = {
    schemaVersion: 1,
    simulated: true,
    oversPerInnings: 20,
    playersPerTeam: 11,
    initialBattingTeamId: india.id,
    initialBowlingTeamId: australia.id,
    teams: {
      [india.id]: {
        id: india.id,
        name: india.name,
        shortCode: india.shortCode,
        players: indiaPlayers.map((p) => ({ id: p.id, name: p.name, skill: p.skill })),
      },
      [australia.id]: {
        id: australia.id,
        name: australia.name,
        shortCode: australia.shortCode,
        players: australiaPlayers.map((p) => ({ id: p.id, name: p.name, skill: p.skill })),
      },
    },
  };

  const cycle = await tx.matchCycle.create({
    data: {
      id: DEMO_CYCLE_INITIAL_ID,
      match_id: DEMO_MATCH_ID,
      cycle_no: 1,
      team_a: india.id,
      team_b: australia.id,
      roster: rosterPayload as unknown as Prisma.InputJsonValue,
      rules_version: "t20-sim-v1",
      seed: "krikbuzz-demo-cycle-1",
      start_seq: 1n,
      end_seq: null,
    },
  });

  await tx.innings.create({
    data: {
      cycle_id: cycle.id,
      innings_no: 1,
      batting_team: india.id,
      bowling_team: australia.id,
      runs: 0,
      wickets: 0,
      legal_balls: 0,
      status: "live",
    },
  });

  await tx.over.create({
    data: {
      cycle_id: cycle.id,
      innings: 1,
      over_no: 1,
      runs: 0,
      legal_balls: 0,
      status: "open",
    },
  });

  const initialSnapshot = {
    schemaVersion: 1,
    innings: 1,
    over: 1,
    battingTeamId: india.id,
    bowlingTeamId: australia.id,
    strikerId: initialStriker.id,
    nonStrikerId: initialNonStriker.id,
    bowlerId: initialBowler.id,
    freeHit: false,
    target: null,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    legalInOver: 0,
    overAttempts: 0,
  };

  const initialWindow = {
    cycleId: 1,
    innings: 1,
    over: 1,
    status: "open",
  };

  await tx.matchState.create({
    data: {
      match_id: DEMO_MATCH_ID,
      cycle_id: cycle.id,
      last_seq: 0n,
      next_due_at: new Date(),
      rng_position: 0n,
      snapshot: initialSnapshot as unknown as Prisma.InputJsonValue,
      window: initialWindow as unknown as Prisma.InputJsonValue,
      revision: 0n,
    },
  });

  return { initialized: true };
}
