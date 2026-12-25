import { Queue } from "bullmq";
import { createRedisClient, type Redis } from "@krikbuzz/redis";

export interface CommentaryJobPayload {
  schemaVersion: 1;
  matchId: string;
  cycleId: string;
  cycleNo: number;
  innings: 1 | 2;
  ballSeq: number;
  ballId: string;
}

export interface InningsSummaryJobPayload {
  schemaVersion: 1;
  matchId: string;
  cycleId: string;
  cycleNo: number;
  innings: 1 | 2;
  inningsId: string;
  finalSeq: number;
}

export function getAiQueueNames(envName: string) {
  const prefix = `krikbuzz-${envName}`;
  return {
    commentary: `${prefix}-ai-commentary`,
    inningsSummary: `${prefix}-ai-innings-summary`,
  };
}

export function createBullMqRedisConnection(redisUrl: string): Redis {
  const client = createRedisClient({ url: redisUrl });
  client.options.maxRetriesPerRequest = null;
  client.options.enableReadyCheck = false;
  return client;
}

export function createAiQueues(envName: string, connection: Redis) {
  const names = getAiQueueNames(envName);

  const commentaryQueue = new Queue<CommentaryJobPayload>(names.commentary, {
    connection: connection as never,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: { count: 200 },
      removeOnFail: { count: 200 },
    },
  });

  const summaryQueue = new Queue<InningsSummaryJobPayload>(names.inningsSummary, {
    connection: connection as never,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 1500 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 100 },
    },
  });

  return { names, commentaryQueue, summaryQueue };
}

export function makeCommentaryJobId(matchId: string, ballSeq: number): string {
  return `commentary_${matchId}_${ballSeq}`;
}

export function makeSummaryJobId(cycleUuid: string, innings: number): string {
  return `summary_${cycleUuid}_${innings}`;
}
