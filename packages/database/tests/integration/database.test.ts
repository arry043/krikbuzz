import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  hashPassword,
  lockMatchStateRow,
  lockOverRow,
  runTransaction,
  toSafeNumber,
  verifyPassword,
  type PrismaClient,
} from "../../src/index";
import { runSeed } from "../../prisma/seed/index";
import { createTestPrisma, TEST_DATABASE_URL } from "../fixtures/test-db";

describe("Database Seed Idempotency, Transactions & Utilities", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("seeds idempotently across repeated executions without resetting progressed state", async () => {
    const first = await runSeed(TEST_DATABASE_URL);
    expect(first.teams).toBe(2);
    expect(first.players).toBe(22);

    const second = await runSeed(TEST_DATABASE_URL);
    expect(second.teams).toBe(2);
    expect(second.players).toBe(22);
    expect(second.demoInitialized).toBe(false);
    expect(second.devFansCreated).toBe(0);

    const match = await prisma.match.findUnique({ where: { id: "demo" } });
    const state = await prisma.matchState.findUnique({ where: { match_id: "demo" } });
    expect(match?.title).toBe("India vs Australia");
    expect(state).not.toBeNull();

    // Simulate progressed state in a rolled-back or temporary state check
    const originalSeq = state!.last_seq;
    await prisma.matchState.update({
      where: { match_id: "demo" },
      data: { last_seq: originalSeq + 5n },
    });

    await runSeed(TEST_DATABASE_URL);
    const afterReseed = await prisma.matchState.findUnique({ where: { match_id: "demo" } });
    expect(afterReseed?.last_seq).toBe(originalSeq + 5n);

    // Restore original seq
    await prisma.matchState.update({
      where: { match_id: "demo" },
      data: { last_seq: originalSeq },
    });
  });

  it("rolls back dependent writes when a transaction fails", async () => {
    const email = `rollback-${crypto.randomBytes(4).toString("hex")}@krikbuzz.test`;

    await expect(
      runTransaction(prisma, async (tx) => {
        await tx.user.create({
          data: {
            email,
            password_hash: "hash",
            name: "Rollback User",
            role: "fan",
          },
        });
        throw new Error("Simulated failure");
      }),
    ).rejects.toThrow("Simulated failure");

    const found = await prisma.user.findUnique({ where: { email } });
    expect(found).toBeNull();
  });

  it("acquires match_state and over locks in consistent order", async () => {
    await runTransaction(prisma, async (tx) => {
      const state = await lockMatchStateRow(tx, "demo");
      expect(state).not.toBeNull();
      const over = await lockOverRow(tx, state!.cycle_id, 1, 1);
      expect(over).not.toBeNull();
      expect(["open", "started", "settled"]).toContain(over?.status);
    });
  });

  it("hashes identical passwords to distinct Argon2id salts and preserves whitespace", async () => {
    const pw = "  correct horse battery staple  ";
    const h1 = await hashPassword(pw);
    const h2 = await hashPassword(pw);
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(h1, pw)).toBe(true);
    expect(await verifyPassword(h1, pw.trim())).toBe(false);
  });

  it("validates BigInt safe integer conversion", () => {
    expect(toSafeNumber(42n)).toBe(42);
    expect(() => toSafeNumber(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(RangeError);
    expect(() => toSafeNumber(-1n)).toThrow(RangeError);
  });
});
