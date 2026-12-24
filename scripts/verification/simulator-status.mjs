import { loadEnv } from "../utilities/lib.mjs";

const env = loadEnv();
const dbUrl = process.env.DATABASE_URL || env.DATABASE_URL;

const { createPrismaClient, getOutboxStats, getMatchSummary } =
  await import("../../packages/database/dist/index.js");

const prisma = createPrismaClient({ connectionString: dbUrl });
try {
  const [match, outbox, stateRow] = await Promise.all([
    getMatchSummary(prisma, "demo"),
    getOutboxStats(prisma, "realtime"),
    prisma.matchState.findUnique({ where: { match_id: "demo" } }),
  ]);

  if (!match || !stateRow) {
    console.error("Match 'demo' not initialized.");
    process.exit(1);
  }

  const lastDeliveryAgeSec = Math.max(0, (Date.now() - Date.parse(match.updatedAt)) / 1000).toFixed(
    1,
  );

  console.log(`Match           ${match.id}`);
  console.log(`Status          ${match.status.toUpperCase()}`);
  console.log(`Cycle           ${match.cycleId}`);
  console.log(`Innings         ${match.innings}`);
  console.log(`Score           ${match.score.runs}/${match.score.wickets}`);
  console.log(`Overs           ${match.score.overs}`);
  console.log(`Last Seq        ${match.lastSeq}`);
  console.log(`Interval        ${env.SIMULATOR_INTERVAL_MS || 2500} ms`);
  console.log(`Last Delivery   ${lastDeliveryAgeSec}s ago`);
  console.log(`Outbox Pending  ${outbox.pendingCount}`);
} finally {
  await prisma.$disconnect();
}
