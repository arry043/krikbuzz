import { loadSimulatorEnv } from "@krikbuzz/config";
import {
  commitNextDelivery,
  disconnectSharedPrismaClient,
  getSharedPrismaClient,
} from "@krikbuzz/database";
import { createLogger } from "@krikbuzz/logger";

const DEMO_MATCH_ID = "demo";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

async function main(): Promise<void> {
  const env = loadSimulatorEnv();
  const logger = createLogger({
    service: "simulator",
    instanceId: env.INSTANCE_ID === "api-a" ? "simulator-1" : env.INSTANCE_ID,
    env: env.NODE_ENV,
    level: env.LOG_LEVEL,
  });

  const prisma = getSharedPrismaClient({ connectionString: env.DATABASE_URL });
  await prisma.$connect();

  let shuttingDown = false;
  let activeLoopPromise: Promise<void> | null = null;

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Simulator shutting down gracefully", { signal });
    void Promise.resolve(activeLoopPromise)
      .catch(() => {})
      .then(() => disconnectSharedPrismaClient())
      .finally(() => process.exit(0));
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  if (!env.SIMULATOR_ENABLED) {
    logger.info("Simulator started in IDLE mode (SIMULATOR_ENABLED=false)", {
      state: "IDLE",
      phase: env.APP_PHASE,
      intervalMs: env.SIMULATOR_INTERVAL_MS,
    });
    while (!shuttingDown) {
      await sleep(5000);
    }
    return;
  }

  logger.info("Simulator scheduler active", {
    state: "RUNNING",
    matchId: DEMO_MATCH_ID,
    intervalMs: env.SIMULATOR_INTERVAL_MS,
  });

  let lastCommittedAtMs = 0;

  activeLoopPromise = (async () => {
    while (!shuttingDown) {
      try {
        const result = await commitNextDelivery(prisma, {
          matchId: DEMO_MATCH_ID,
          trigger: "scheduled",
          engineMode: "full_t20",
          intervalMs: env.SIMULATOR_INTERVAL_MS,
        });

        if (result.committed) {
          const nowMs = Date.now();
          const intervalSinceLastMs = lastCommittedAtMs > 0 ? nowMs - lastCommittedAtMs : null;
          lastCommittedAtMs = nowMs;

          logger.info("Committed scheduled delivery", {
            matchId: DEMO_MATCH_ID,
            cycleId: result.cycleId,
            seq: result.seq,
            innings: result.ball.innings,
            over: result.ball.over,
            ball: result.ball.ball,
            runs: result.ball.score.runs,
            wickets: result.ball.score.wickets,
            overs: result.ball.score.overs,
            txDurationMs: result.transactionDurationMs,
            intervalSinceLastMs,
            newCycleNo: result.newCycleNo,
          });

          const waitMs = Math.max(50, env.SIMULATOR_INTERVAL_MS - result.transactionDurationMs);
          await sleep(waitMs);
        } else {
          const msUntilDue = result.nextDueAt.getTime() - Date.now();
          const waitMs = Math.max(25, Math.min(msUntilDue, env.SIMULATOR_INTERVAL_MS));
          await sleep(waitMs);
        }
      } catch (error) {
        logger.warn("Simulator delivery tick failed; backing off", {
          error: error instanceof Error ? error.message : "UnknownError",
        });
        await sleep(1000);
      }
    }
  })();

  await activeLoopPromise;
}

void main();
