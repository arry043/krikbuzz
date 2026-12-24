import { Prisma, type PrismaClient } from "@prisma/client";
import { isTransientConflictError } from "./errors";

export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface TransactionOptions {
  maxWait?: number;
  timeout?: number;
  isolationLevel?: Prisma.TransactionIsolationLevel;
}

export interface RetryTransactionOptions extends TransactionOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
}

export interface LockedMatchStateRow {
  id: string;
  match_id: string;
  cycle_id: string;
  last_seq: bigint;
  next_due_at: Date;
  rng_position: bigint;
  snapshot: Prisma.JsonValue;
  window: Prisma.JsonValue | null;
  revision: bigint;
}

export interface LockedOverRow {
  id: string;
  cycle_id: string;
  innings: number;
  over_no: number;
  runs: number;
  legal_balls: number;
  first_seq: bigint | null;
  final_seq: bigint | null;
  status: string;
  settled_at: Date | null;
}

export interface OutboxEnqueueInput {
  eventKey: string;
  destination: string;
  matchId: string;
  cycleId?: string | null;
  sourceSeq?: bigint | null;
  kind: string;
  payload: Prisma.InputJsonValue;
}

export async function runTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  return prisma.$transaction(fn, {
    maxWait: options.maxWait ?? 5000,
    timeout: options.timeout ?? 10000,
    ...(options.isolationLevel ? { isolationLevel: options.isolationLevel } : {}),
  });
}

/**
 * Retries a pure, idempotent database transaction only on transient PostgreSQL
 * serialization/deadlock conflicts. Never wrap external side effects inside this helper.
 */
export async function runSerializableRetryTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options: RetryTransactionOptions = {},
): Promise<T> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseDelayMs = options.baseDelayMs ?? 15;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await runTransaction(prisma, fn, options);
    } catch (error) {
      lastError = error;
      if (!isTransientConflictError(error) || attempt === maxAttempts) {
        throw error;
      }
      const jitter = Math.floor(Math.random() * baseDelayMs);
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt + jitter));
    }
  }

  throw lastError;
}

/**
 * Acquires a row-level FOR UPDATE lock on match_state for the given matchId.
 * Must always be acquired BEFORE locking overs (consistent lock ordering).
 */
export async function lockMatchStateRow(
  tx: Prisma.TransactionClient,
  matchId: string,
): Promise<LockedMatchStateRow | null> {
  const rows = await tx.$queryRaw<LockedMatchStateRow[]>`
    SELECT id, match_id, cycle_id, last_seq, next_due_at, rng_position, snapshot, "window", revision
    FROM match_state
    WHERE match_id = ${matchId}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

/**
 * Acquires a row-level FOR UPDATE lock on an over row after match_state lock.
 */
export async function lockOverRow(
  tx: Prisma.TransactionClient,
  cycleId: string,
  innings: number,
  overNo: number,
): Promise<LockedOverRow | null> {
  const rows = await tx.$queryRaw<LockedOverRow[]>`
    SELECT id, cycle_id, innings, over_no, runs, legal_balls, first_seq, final_seq, status, settled_at
    FROM overs
    WHERE cycle_id = ${cycleId}::uuid AND innings = ${innings} AND over_no = ${overNo}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

/**
 * Reads the currently open cycle for a match (end_seq IS NULL).
 */
export async function readCurrentActiveCycle(tx: DbClient, matchId: string) {
  return tx.matchCycle.findFirst({
    where: {
      match_id: matchId,
      end_seq: null,
    },
    orderBy: {
      cycle_no: "desc",
    },
  });
}

/**
 * Inserts a durable outbox record inside an active database transaction.
 */
export async function enqueueOutboxEvent(tx: Prisma.TransactionClient, input: OutboxEnqueueInput) {
  return tx.outboxEvent.create({
    data: {
      event_key: input.eventKey,
      destination: input.destination,
      match_id: input.matchId,
      cycle_id: input.cycleId ?? null,
      source_seq: input.sourceSeq ?? null,
      kind: input.kind,
      payload: input.payload,
    },
  });
}
