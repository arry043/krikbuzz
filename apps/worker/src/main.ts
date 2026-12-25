import { Worker } from "bullmq";
import {
  AiBudgetService,
  CommentaryGeneratorService,
  InningsSummaryGeneratorService,
} from "@krikbuzz/ai";
import { loadWorkerEnv } from "@krikbuzz/config";
import {
  claimPendingOutboxBatch,
  disconnectSharedPrismaClient,
  getSharedPrismaClient,
  markOutboxEventPublished,
  markOutboxEventRetry,
  reconcileMissingAiWork,
} from "@krikbuzz/database";
import { createLogger } from "@krikbuzz/logger";
import { createRedisClient } from "@krikbuzz/redis";
import { processCommentaryJob } from "./processors/commentary.processor";
import { configureWebPush, processWicketPushJob } from "./processors/push.processor";
import { processSummaryJob } from "./processors/summary.processor";
import {
  createAiQueues,
  createBullMqRedisConnection,
  makeCommentaryJobId,
  makeSummaryJobId,
  type CommentaryJobPayload,
  type InningsSummaryJobPayload,
} from "./queues/ai-queues";
import {
  createPushQueue,
  makeWicketPushJobId,
  type WicketPushJobPayload,
} from "./queues/push-queue";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

async function main(): Promise<void> {
  const env = loadWorkerEnv();
  const instanceId = env.INSTANCE_ID === "api-a" ? "worker-1" : env.INSTANCE_ID;
  const logger = createLogger({
    service: "worker",
    instanceId,
    env: env.NODE_ENV,
    level: env.LOG_LEVEL,
  });

  const prisma = getSharedPrismaClient({ connectionString: env.DATABASE_URL });
  await prisma.$connect();

  const queueConn = createBullMqRedisConnection(env.REDIS_URL);
  const budgetRedis = createRedisClient({ url: env.REDIS_URL, lazyConnect: true });
  await budgetRedis.connect().catch(() => {});

  const budgetService = new AiBudgetService(budgetRedis);
  const commentaryGenerator = new CommentaryGeneratorService(budgetService);
  const summaryGenerator = new InningsSummaryGeneratorService(budgetService);

  const { names, commentaryQueue, summaryQueue } = createAiQueues(env.NODE_ENV, queueConn);
  const { queueName: pushQueueName, pushQueue } = createPushQueue(env.NODE_ENV, queueConn);
  const vapidConfigured = configureWebPush({
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT,
  });

  const commentaryWorker = new Worker<CommentaryJobPayload>(
    names.commentary,
    async (job) => processCommentaryJob(prisma, commentaryGenerator, job.data),
    {
      connection: createBullMqRedisConnection(env.REDIS_URL) as never,
      concurrency: Number(process.env.AI_COMMENTARY_CONCURRENCY || 4),
    },
  );

  const summaryWorker = new Worker<InningsSummaryJobPayload>(
    names.inningsSummary,
    async (job) => processSummaryJob(prisma, summaryGenerator, job.data),
    {
      connection: createBullMqRedisConnection(env.REDIS_URL) as never,
      concurrency: Number(process.env.AI_SUMMARY_CONCURRENCY || 2),
    },
  );

  const pushWorker = new Worker<WicketPushJobPayload>(
    pushQueueName,
    async (job) => processWicketPushJob(job.data, vapidConfigured),
    {
      connection: createBullMqRedisConnection(env.REDIS_URL) as never,
      concurrency: Number(process.env.PUSH_CONCURRENCY || 2),
    },
  );

  commentaryWorker.on("failed", (job, err) => {
    logger.warn("Commentary job failed", { jobId: job?.id, error: err.message });
  });
  summaryWorker.on("failed", (job, err) => {
    logger.warn("Innings summary job failed", { jobId: job?.id, error: err.message });
  });
  pushWorker.on("failed", (job, err) => {
    logger.warn("Wicket push job failed", { jobId: job?.id, error: err.message });
  });

  let shuttingDown = false;

  const reconcileTimer = setInterval(() => {
    if (shuttingDown) return;
    void reconcileMissingAiWork(prisma, { limit: 50 }).catch((err) => {
      logger.warn("AI missing-work reconciliation failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }, 30_000);

  logger.info("AI & Push BullMQ worker & durable dispatcher started", {
    state: "RUNNING",
    instanceId,
    commentaryQueue: names.commentary,
    summaryQueue: names.inningsSummary,
    pushQueue: pushQueueName,
    vapidConfigured,
  });

  const pushDispatcherLoop = (async () => {
    while (!shuttingDown) {
      try {
        const batch = await claimPendingOutboxBatch(prisma, {
          destination: "push",
          leaseOwner: instanceId,
          leaseDurationMs: 10_000,
          limit: 40,
        });

        if (batch.length === 0) {
          await sleep(250);
          continue;
        }

        for (const row of batch) {
          if (shuttingDown) break;
          try {
            if (row.kind === "wicket_push") {
              const payload = row.payload as unknown as WicketPushJobPayload;
              await pushQueue.add("wicket", payload, {
                jobId: makeWicketPushJobId(payload.matchId, payload.ballSeq),
              });
            }
            await markOutboxEventPublished(prisma, row.id, instanceId);
          } catch (err) {
            const backoffMs = Math.min(10_000, 500 * Math.pow(2, Math.min(row.attempts, 4)));
            await markOutboxEventRetry(prisma, row.id, instanceId, backoffMs).catch(() => {});
            logger.warn("Failed to dispatch push outbox intent", {
              eventId: row.id,
              kind: row.kind,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }
      } catch (err) {
        logger.error("Push dispatcher loop error", {
          error: err instanceof Error ? err.message : String(err),
        });
        await sleep(500);
      }
    }
  })();

  const dispatcherLoop = (async () => {
    while (!shuttingDown) {
      try {
        const batch = await claimPendingOutboxBatch(prisma, {
          destination: "ai",
          leaseOwner: instanceId,
          leaseDurationMs: 10_000,
          limit: 40,
        });

        if (batch.length === 0) {
          await sleep(150);
          continue;
        }

        for (const row of batch) {
          if (shuttingDown) break;
          try {
            if (row.kind === "ai_commentary") {
              const payload = row.payload as unknown as CommentaryJobPayload;
              await commentaryQueue.add("generate", payload, {
                jobId: makeCommentaryJobId(payload.matchId, payload.ballSeq),
              });
            } else if (row.kind === "ai_innings_summary") {
              const payload = row.payload as unknown as InningsSummaryJobPayload;
              await summaryQueue.add("summarize", payload, {
                jobId: makeSummaryJobId(payload.cycleId, payload.innings),
              });
            }
            await markOutboxEventPublished(prisma, row.id, instanceId);
          } catch (err) {
            const backoffMs = Math.min(10_000, 500 * Math.pow(2, Math.min(row.attempts, 4)));
            await markOutboxEventRetry(prisma, row.id, instanceId, backoffMs).catch(() => {});
            logger.warn("Failed to dispatch AI outbox intent", {
              eventId: row.id,
              kind: row.kind,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }
      } catch (err) {
        logger.error("AI dispatcher loop error", {
          error: err instanceof Error ? err.message : String(err),
        });
        await sleep(500);
      }
    }
  })();

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("AI worker shutting down gracefully", { signal });
    clearInterval(reconcileTimer);
    void Promise.allSettled([
      dispatcherLoop,
      pushDispatcherLoop,
      commentaryWorker.close(),
      summaryWorker.close(),
      pushWorker.close(),
      commentaryQueue.close(),
      summaryQueue.close(),
      pushQueue.close(),
      queueConn.quit(),
      budgetRedis.quit(),
      disconnectSharedPrismaClient(),
    ]).finally(() => process.exit(0));
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

void main();
