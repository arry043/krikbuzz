import { loadWorkerEnv } from "@krikbuzz/config";
import {
  claimPendingOutboxBatch,
  disconnectSharedPrismaClient,
  getSharedPrismaClient,
  markOutboxEventPublished,
  markOutboxEventRetry,
} from "@krikbuzz/database";
import { createLogger } from "@krikbuzz/logger";
import { getMatchEventsChannel } from "@krikbuzz/realtime";
import { createRedisClient } from "@krikbuzz/redis";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

async function main(): Promise<void> {
  const env = loadWorkerEnv();
  const instanceId = env.INSTANCE_ID === "api-a" ? "relay-1" : env.INSTANCE_ID;
  const logger = createLogger({
    service: "relay",
    instanceId,
    env: env.NODE_ENV,
    level: env.LOG_LEVEL,
  });

  const prisma = getSharedPrismaClient({ connectionString: env.DATABASE_URL });
  await prisma.$connect();

  const redis = createRedisClient({
    url: env.REDIS_URL,
    connectTimeoutMs: 2000,
    lazyConnect: true,
  });

  let shuttingDown = false;
  let loopPromise: Promise<void> | null = null;

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Outbox relay shutting down gracefully", { signal });
    void Promise.resolve(loopPromise)
      .catch(() => {})
      .then(() => Promise.allSettled([redis.quit(), disconnectSharedPrismaClient()]))
      .finally(() => process.exit(0));
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  logger.info("Outbox relay active", {
    state: "RUNNING",
    instanceId,
    destination: "realtime",
  });

  loopPromise = (async () => {
    while (!shuttingDown) {
      try {
        const batch = await claimPendingOutboxBatch(prisma, {
          destination: "realtime",
          leaseOwner: instanceId,
          leaseDurationMs: 5000,
          limit: 50,
        });

        if (batch.length === 0) {
          await sleep(25);
          continue;
        }

        if (redis.status === "wait" || redis.status === "close" || redis.status === "end") {
          await redis.connect();
        }

        for (const row of batch) {
          if (shuttingDown) break;
          const channel = getMatchEventsChannel(env.NODE_ENV, row.match_id);
          const pubStart = Date.now();
          try {
            const payloadStr = JSON.stringify(row.payload);
            await redis.publish(channel, payloadStr);
            await markOutboxEventPublished(prisma, row.id, instanceId);

            if (row.kind === "ball") {
              logger.debug("Published outbox ball event", {
                matchId: row.match_id,
                seq: row.source_seq !== null ? Number(row.source_seq) : null,
                publishMs: Date.now() - pubStart,
                pickupAgeMs: Date.now() - row.created_at.getTime(),
              });
            }
          } catch (pubErr) {
            const backoffMs = Math.min(5000, 250 * Math.pow(2, Math.min(row.attempts, 5)));
            await markOutboxEventRetry(prisma, row.id, instanceId, backoffMs).catch(() => {});
            logger.warn("Failed to publish outbox event; scheduled retry", {
              eventId: row.id,
              kind: row.kind,
              attempts: row.attempts,
              error: pubErr instanceof Error ? pubErr.name : "PublishError",
            });
          }
        }
      } catch (loopErr) {
        logger.warn("Relay poll cycle error; backing off", {
          error: loopErr instanceof Error ? loopErr.name : "RelayError",
        });
        await sleep(500);
      }
    }
  })();

  await loopPromise;
}

void main();
