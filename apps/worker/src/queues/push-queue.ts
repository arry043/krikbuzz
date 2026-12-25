import { Queue, type ConnectionOptions } from "bullmq";

export interface WicketPushJobPayload {
  schemaVersion: 1;
  type: "wicket";
  eventId: string;
  matchId: string;
  cycleId: number;
  ballId: string;
  ballSeq: number;
  dismissedBatter: string;
  dismissalKind: string;
  score: string;
  url: string;
  occurredAt: string;
}

export function createPushQueue(nodeEnv: string, connection: ConnectionOptions) {
  const queueName = `krikbuzz_${nodeEnv}_push-wickets`;
  const pushQueue = new Queue<WicketPushJobPayload>(queueName, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: { count: 200 },
      removeOnFail: { count: 200 },
    },
  });

  return { queueName, pushQueue };
}

export function makeWicketPushJobId(matchId: string, ballSeq: number): string {
  return `wicket-${matchId}-${ballSeq}`;
}
