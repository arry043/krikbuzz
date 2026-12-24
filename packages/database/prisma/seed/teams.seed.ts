import type { Prisma } from "@prisma/client";

export interface SeedTeamDef {
  id: string;
  name: string;
  shortCode: string;
}

export const DEMO_TEAMS: readonly SeedTeamDef[] = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    name: "India",
    shortCode: "IND",
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    name: "Australia",
    shortCode: "AUS",
  },
] as const;

export async function seedTeams(tx: Prisma.TransactionClient): Promise<void> {
  for (const team of DEMO_TEAMS) {
    await tx.team.upsert({
      where: { id: team.id },
      update: {
        name: team.name,
        short_code: team.shortCode,
      },
      create: {
        id: team.id,
        name: team.name,
        short_code: team.shortCode,
      },
    });
  }
}
