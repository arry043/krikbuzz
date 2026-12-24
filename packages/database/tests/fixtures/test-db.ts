import { createPrismaClient, type PrismaClient } from "../../src/client";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  "postgresql://krikbuzz_test:krikbuzz_test_local_only@127.0.0.1:55432/krikbuzz_test?schema=public";

export function createTestPrisma(): PrismaClient {
  return createPrismaClient({ connectionString: TEST_DATABASE_URL });
}
