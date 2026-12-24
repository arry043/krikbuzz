import { Pool, type PoolConfig } from "pg";
import type { PrismaClient } from "@prisma/client";

export interface DatabaseClientOptions {
  connectionString: string;
  max?: number;
  connectionTimeoutMillis?: number;
  idleTimeoutMillis?: number;
}

export interface DatabaseHealthResult {
  ok: boolean;
  latencyMs: number;
}

export function createDatabasePool(options: DatabaseClientOptions): Pool {
  const config: PoolConfig = {
    connectionString: options.connectionString,
    max: options.max ?? 5,
    connectionTimeoutMillis: options.connectionTimeoutMillis ?? 2000,
    idleTimeoutMillis: options.idleTimeoutMillis ?? 10000,
    allowExitOnIdle: true,
  };
  return new Pool(config);
}

/**
 * Verifies PostgreSQL connectivity using a minimal SELECT 1 query.
 * Never returns connection strings or raw error details to callers.
 */
export async function pingDatabase(pool: Pool, timeoutMs = 2000): Promise<DatabaseHealthResult> {
  const start = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    const queryPromise = pool.query("SELECT 1 AS ok");
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("PostgreSQL ping timeout")), timeoutMs);
    });
    await Promise.race([queryPromise, timeoutPromise]);
    return { ok: true, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Verifies Prisma PostgreSQL connectivity using a minimal SELECT 1 query.
 */
export async function pingPrismaDatabase(
  prisma: PrismaClient,
  timeoutMs = 2000,
): Promise<DatabaseHealthResult> {
  const start = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    const queryPromise = prisma.$queryRawUnsafe("SELECT 1 AS ok");
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("PostgreSQL ping timeout")), timeoutMs);
    });
    await Promise.race([queryPromise, timeoutPromise]);
    return { ok: true, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export type { Pool };
