import { createPrismaClient } from "../../src/client";
import { seedTeams } from "./teams.seed";
import { seedPlayers } from "./players.seed";
import { seedDemoMatch } from "./matches.seed";
import { seedDevFans } from "./users.seed";

export interface SeedResult {
  teams: number;
  players: number;
  demoInitialized: boolean;
  devFansCreated: number;
}

export async function runSeed(connectionString?: string): Promise<SeedResult> {
  const prisma = createPrismaClient({ connectionString });
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        await seedTeams(tx);
        await seedPlayers(tx);
        const matchRes = await seedDemoMatch(tx);
        const devFansCreated = await seedDevFans(tx);

        const [teams, players] = await Promise.all([tx.team.count(), tx.player.count()]);

        return {
          teams,
          players,
          demoInitialized: matchRes.initialized,
          devFansCreated,
        };
      },
      { maxWait: 10000, timeout: 30000 },
    );

    return result;
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  (process.argv[1].endsWith("seed/index.ts") || process.argv[1].endsWith("seed/index.js"));

if (isDirectExecution) {
  runSeed()
    .then((res) => {
      console.log(
        `Seed completed: teams=${res.teams}, players=${res.players}, demoInitialized=${res.demoInitialized}, devFansCreated=${res.devFansCreated}`,
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err instanceof Error ? err.message : "Unknown error");
      process.exit(1);
    });
}
