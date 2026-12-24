import type { Prisma, PrismaClient } from "@prisma/client";
import type { DbClient } from "../transactions";

export interface ClaimedOutboxRow {
  id: string;
  created_at: Date;
  event_key: string;
  destination: string;
  match_id: string;
  cycle_id: string | null;
  source_seq: bigint | null;
  kind: string;
  payload: Prisma.JsonValue;
  attempts: number;
}

/**
 * Claims up to `limit` pending outbox events for `destination` using FOR UPDATE SKIP LOCKED.
 * Releases DB row locks immediately on commit so Redis network I/O never holds DB locks.
 */
export async function claimPendingOutboxBatch(
  prisma: PrismaClient,
  params: {
    destination: string;
    leaseOwner: string;
    leaseDurationMs?: number;
    limit?: number;
  },
): Promise<ClaimedOutboxRow[]> {
  const leaseMs = params.leaseDurationMs ?? 5000;
  const limit = Math.max(1, Math.min(params.limit ?? 50, 200));

  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<ClaimedOutboxRow[]>`
      WITH candidate AS (
        SELECT id
        FROM outbox_events
        WHERE destination = ${params.destination}
          AND published_at IS NULL
          AND next_retry <= NOW()
          AND (lease_until IS NULL OR lease_until < NOW())
        ORDER BY source_seq ASC NULLS LAST, created_at ASC, id ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE outbox_events o
      SET lease_owner = ${params.leaseOwner},
          lease_until = NOW() + (${leaseMs} * INTERVAL '1 millisecond'),
          attempts = o.attempts + 1
      FROM candidate c
      WHERE o.id = c.id
      RETURNING o.id, o.created_at, o.event_key, o.destination, o.match_id, o.cycle_id, o.source_seq, o.kind, o.payload, o.attempts
    `;
    return rows;
  });
}

export async function markOutboxEventPublished(
  db: DbClient,
  eventId: string,
  leaseOwner: string,
): Promise<number> {
  const res = await db.outboxEvent.updateMany({
    where: {
      id: eventId,
      lease_owner: leaseOwner,
      published_at: null,
    },
    data: {
      published_at: new Date(),
      lease_until: null,
    },
  });
  return res.count;
}

export async function markOutboxEventRetry(
  db: DbClient,
  eventId: string,
  leaseOwner: string,
  backoffMs: number,
): Promise<void> {
  await db.outboxEvent.updateMany({
    where: {
      id: eventId,
      lease_owner: leaseOwner,
      published_at: null,
    },
    data: {
      lease_until: null,
      next_retry: new Date(Date.now() + Math.max(100, backoffMs)),
    },
  });
}

export async function getOutboxStats(db: DbClient, destination = "realtime") {
  const [pendingCount, oldestPending] = await Promise.all([
    db.outboxEvent.count({
      where: {
        destination,
        published_at: null,
      },
    }),
    db.outboxEvent.findFirst({
      where: {
        destination,
        published_at: null,
      },
      orderBy: { created_at: "asc" },
      select: { created_at: true },
    }),
  ]);

  return {
    pendingCount,
    oldestPendingAt: oldestPending?.created_at ?? null,
    oldestPendingAgeMs: oldestPending
      ? Math.max(0, Date.now() - oldestPending.created_at.getTime())
      : 0,
  };
}
