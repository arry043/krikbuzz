import { Prisma, PrismaClient } from "@prisma/client";

export interface PrismaClientOptions {
  connectionString?: string;
  logQueries?: boolean;
}

const globalForPrisma = globalThis as unknown as {
  __krikbuzzPrisma?: PrismaClient;
};

/**
 * Creates a configured PrismaClient instance.
 * Prefer getSharedPrismaClient() in long-lived processes to avoid connection leaks.
 */
export function createPrismaClient(options: PrismaClientOptions = {}): PrismaClient {
  const log: Prisma.LogLevel[] = options.logQueries
    ? ["query", "warn", "error"]
    : ["warn", "error"];

  return new PrismaClient({
    ...(options.connectionString ? { datasources: { db: { url: options.connectionString } } } : {}),
    log,
  });
}

/**
 * Returns a process-wide singleton PrismaClient.
 * Caches on globalThis in non-production to prevent connection exhaustion during watch-mode reloads.
 */
export function getSharedPrismaClient(options: PrismaClientOptions = {}): PrismaClient {
  if (process.env.NODE_ENV !== "production") {
    if (!globalForPrisma.__krikbuzzPrisma) {
      globalForPrisma.__krikbuzzPrisma = createPrismaClient(options);
    }
    return globalForPrisma.__krikbuzzPrisma;
  }

  if (!globalForPrisma.__krikbuzzPrisma) {
    globalForPrisma.__krikbuzzPrisma = createPrismaClient(options);
  }
  return globalForPrisma.__krikbuzzPrisma;
}

export async function disconnectSharedPrismaClient(): Promise<void> {
  if (globalForPrisma.__krikbuzzPrisma) {
    await globalForPrisma.__krikbuzzPrisma.$disconnect();
    globalForPrisma.__krikbuzzPrisma = undefined;
  }
}

export { Prisma, PrismaClient, type User, type Session } from "@prisma/client";
