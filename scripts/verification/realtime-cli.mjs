import { createRequire } from "node:module";
import { loadEnv } from "../utilities/lib.mjs";

const require = createRequire(import.meta.url);
const { PrismaClient } = require("../../packages/database/node_modules/@prisma/client");

const mode = process.argv[2] || "status";
const BASE_URL = process.env.REALTIME_BASE_URL || "http://127.0.0.1:8080";
const env = loadEnv();
const DATABASE_URL =
  process.env.DATABASE_URL ||
  env.DATABASE_URL ||
  "postgresql://krikbuzz:krikbuzz_local@127.0.0.1:5433/krikbuzz_live?schema=public";

async function probeHubsViaProxy(sampleCount = 8) {
  const counts = {};
  for (let i = 0; i < sampleCount; i++) {
    const res = await fetch(`${BASE_URL}/api/health`);
    const inst = res.headers.get("x-instance-id") || "unknown";
    counts[inst] = (counts[inst] || 0) + 1;
  }
  return counts;
}

async function main() {
  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });
  try {
    const [state, outboxPending, outboxFailed] = await Promise.all([
      prisma.matchState.findUnique({
        where: { match_id: "demo" },
        select: { last_seq: true, cycle_id: true, next_due_at: true },
      }),
      prisma.outboxEvent.count({
        where: { destination: "realtime", published_at: null },
      }),
      prisma.outboxEvent.count({
        where: { destination: "realtime", published_at: null, attempts: { gte: 5 } },
      }),
    ]);

    const readyRes = await fetch(`${BASE_URL}/api/health/ready`);
    const readyJson = await readyRes.json().catch(() => ({}));
    const hubDistribution = await probeHubsViaProxy(10);

    const report = {
      mode,
      proxyBaseUrl: BASE_URL,
      readiness: readyJson,
      hubDistributionAcross10Requests: hubDistribution,
      matchDemo: state
        ? {
            cycleId: state.cycle_id,
            lastSeq: Number(state.last_seq),
            nextDueAt: state.next_due_at.toISOString(),
          }
        : null,
      outbox: {
        pendingRealtime: outboxPending,
        retriedFivePlus: outboxFailed,
      },
    };

    if (mode === "verify") {
      if (!readyRes.ok) {
        throw new Error(`Proxy /api/health/ready failed: ${readyRes.status}`);
      }
      if (!hubDistribution["api-a"] || !hubDistribution["api-b"]) {
        throw new Error(
          `Expected traffic to reach both api-a and api-b, got: ${JSON.stringify(hubDistribution)}`,
        );
      }
      if (!state || Number(state.last_seq) < 1) {
        throw new Error("Expected demo match state with last_seq >= 1");
      }
    }

    console.log(JSON.stringify(report, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
