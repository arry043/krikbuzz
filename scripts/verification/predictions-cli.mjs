import fs from "node:fs";

if (!process.env.DATABASE_URL && fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";
const sub = process.argv[2] || "status";

async function main() {
  if (sub === "status" || sub === "window") {
    const res = await fetch(`${BASE_URL}/api/matches/demo`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    console.log(
      JSON.stringify(
        {
          matchId: data.id,
          cycleId: data.cycleId,
          innings: data.innings,
          overs: data.overs,
          predictionWindow: data.predictionWindow,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (sub === "leaderboard") {
    const res = await fetch(`${BASE_URL}/api/matches/demo/leaderboard?scope=cycle`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (sub === "reconcile") {
    const {
      disconnectSharedPrismaClient,
      getSharedPrismaClient,
      reconcilePredictionsAndLeaderboard,
    } = await import("../../packages/database/dist/index.js");
    const prisma = getSharedPrismaClient();
    try {
      const recon = await reconcilePredictionsAndLeaderboard(prisma, { matchId: "demo" });
      console.log(JSON.stringify(recon, null, 2));
      if (recon.mismatches.length > 0) {
        process.exit(1);
      }
    } finally {
      await disconnectSharedPrismaClient();
    }
    return;
  }

  throw new Error(`Unknown subcommand: ${sub}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
