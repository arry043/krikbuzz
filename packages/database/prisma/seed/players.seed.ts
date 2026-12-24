import type { Prisma } from "@prisma/client";
import { DEMO_TEAMS } from "./teams.seed";

export type PlayingRole = "batter" | "wicketkeeper" | "allrounder" | "bowler";
export type BowlingType = "pace" | "spin" | null;

export interface SimulatedPlayerSkill {
  schemaVersion: 1;
  simulated: true;
  role: PlayingRole;
  battingOrder: number;
  battingAggression: number;
  battingAbility: number;
  bowlingAbility: number;
  bowlingType: BowlingType;
  bowlingEligible: boolean;
  isWicketkeeper: boolean;
  isCaptain: boolean;
}

export interface SeedPlayerDef {
  id: string;
  teamId: string;
  name: string;
  skill: SimulatedPlayerSkill;
}

const INDIA_ID = DEMO_TEAMS[0]!.id;
const AUSTRALIA_ID = DEMO_TEAMS[1]!.id;

function makeSkill(
  role: PlayingRole,
  battingOrder: number,
  battingAggression: number,
  battingAbility: number,
  bowlingAbility: number,
  bowlingType: BowlingType,
  opts: { isWicketkeeper?: boolean; isCaptain?: boolean } = {},
): SimulatedPlayerSkill {
  return {
    schemaVersion: 1,
    simulated: true,
    role,
    battingOrder,
    battingAggression,
    battingAbility,
    bowlingAbility,
    bowlingType,
    bowlingEligible: bowlingType !== null && !opts.isWicketkeeper,
    isWicketkeeper: opts.isWicketkeeper ?? false,
    isCaptain: opts.isCaptain ?? false,
  };
}

export const DEMO_PLAYERS: readonly SeedPlayerDef[] = [
  // India XI (Simulated)
  {
    id: "20000000-0000-4000-8000-000000000001",
    teamId: INDIA_ID,
    name: "Rohit Sharma",
    skill: makeSkill("batter", 1, 0.84, 0.88, 0.15, null, { isCaptain: true }),
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    teamId: INDIA_ID,
    name: "Yashasvi Jaiswal",
    skill: makeSkill("batter", 2, 0.86, 0.84, 0.1, null),
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    teamId: INDIA_ID,
    name: "Virat Kohli",
    skill: makeSkill("batter", 3, 0.78, 0.92, 0.1, null),
  },
  {
    id: "20000000-0000-4000-8000-000000000004",
    teamId: INDIA_ID,
    name: "Suryakumar Yadav",
    skill: makeSkill("batter", 4, 0.9, 0.87, 0.1, null),
  },
  {
    id: "20000000-0000-4000-8000-000000000005",
    teamId: INDIA_ID,
    name: "Rishabh Pant",
    skill: makeSkill("wicketkeeper", 5, 0.85, 0.83, 0.05, null, { isWicketkeeper: true }),
  },
  {
    id: "20000000-0000-4000-8000-000000000006",
    teamId: INDIA_ID,
    name: "Hardik Pandya",
    skill: makeSkill("allrounder", 6, 0.84, 0.79, 0.78, "pace"),
  },
  {
    id: "20000000-0000-4000-8000-000000000007",
    teamId: INDIA_ID,
    name: "Ravindra Jadeja",
    skill: makeSkill("allrounder", 7, 0.74, 0.76, 0.82, "spin"),
  },
  {
    id: "20000000-0000-4000-8000-000000000008",
    teamId: INDIA_ID,
    name: "Axar Patel",
    skill: makeSkill("allrounder", 8, 0.72, 0.71, 0.81, "spin"),
  },
  {
    id: "20000000-0000-4000-8000-000000000009",
    teamId: INDIA_ID,
    name: "Kuldeep Yadav",
    skill: makeSkill("bowler", 9, 0.42, 0.35, 0.87, "spin"),
  },
  {
    id: "20000000-0000-4000-8000-000000000010",
    teamId: INDIA_ID,
    name: "Jasprit Bumrah",
    skill: makeSkill("bowler", 10, 0.38, 0.3, 0.95, "pace"),
  },
  {
    id: "20000000-0000-4000-8000-000000000011",
    teamId: INDIA_ID,
    name: "Arshdeep Singh",
    skill: makeSkill("bowler", 11, 0.35, 0.28, 0.84, "pace"),
  },

  // Australia XI (Simulated)
  {
    id: "20000000-0000-4000-8000-000000000101",
    teamId: AUSTRALIA_ID,
    name: "Travis Head",
    skill: makeSkill("batter", 1, 0.91, 0.87, 0.35, "spin"),
  },
  {
    id: "20000000-0000-4000-8000-000000000102",
    teamId: AUSTRALIA_ID,
    name: "Mitchell Marsh",
    skill: makeSkill("allrounder", 2, 0.84, 0.82, 0.68, "pace", { isCaptain: true }),
  },
  {
    id: "20000000-0000-4000-8000-000000000103",
    teamId: AUSTRALIA_ID,
    name: "Glenn Maxwell",
    skill: makeSkill("allrounder", 3, 0.92, 0.84, 0.72, "spin"),
  },
  {
    id: "20000000-0000-4000-8000-000000000104",
    teamId: AUSTRALIA_ID,
    name: "Marcus Stoinis",
    skill: makeSkill("allrounder", 4, 0.83, 0.79, 0.73, "pace"),
  },
  {
    id: "20000000-0000-4000-8000-000000000105",
    teamId: AUSTRALIA_ID,
    name: "Tim David",
    skill: makeSkill("batter", 5, 0.89, 0.78, 0.1, null),
  },
  {
    id: "20000000-0000-4000-8000-000000000106",
    teamId: AUSTRALIA_ID,
    name: "Josh Inglis",
    skill: makeSkill("wicketkeeper", 6, 0.81, 0.79, 0.05, null, { isWicketkeeper: true }),
  },
  {
    id: "20000000-0000-4000-8000-000000000107",
    teamId: AUSTRALIA_ID,
    name: "Pat Cummins",
    skill: makeSkill("bowler", 7, 0.65, 0.62, 0.89, "pace"),
  },
  {
    id: "20000000-0000-4000-8000-000000000108",
    teamId: AUSTRALIA_ID,
    name: "Mitchell Starc",
    skill: makeSkill("bowler", 8, 0.56, 0.52, 0.91, "pace"),
  },
  {
    id: "20000000-0000-4000-8000-000000000109",
    teamId: AUSTRALIA_ID,
    name: "Adam Zampa",
    skill: makeSkill("bowler", 9, 0.36, 0.32, 0.88, "spin"),
  },
  {
    id: "20000000-0000-4000-8000-000000000110",
    teamId: AUSTRALIA_ID,
    name: "Josh Hazlewood",
    skill: makeSkill("bowler", 10, 0.34, 0.3, 0.9, "pace"),
  },
  {
    id: "20000000-0000-4000-8000-000000000111",
    teamId: AUSTRALIA_ID,
    name: "Nathan Ellis",
    skill: makeSkill("bowler", 11, 0.35, 0.31, 0.83, "pace"),
  },
] as const;

export async function seedPlayers(tx: Prisma.TransactionClient): Promise<void> {
  for (const player of DEMO_PLAYERS) {
    await tx.player.upsert({
      where: { id: player.id },
      update: {
        team_id: player.teamId,
        name: player.name,
        skill: player.skill as unknown as Prisma.InputJsonValue,
      },
      create: {
        id: player.id,
        team_id: player.teamId,
        name: player.name,
        skill: player.skill as unknown as Prisma.InputJsonValue,
      },
    });
  }
}
