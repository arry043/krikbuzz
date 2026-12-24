import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "../../src/client";
import { runSeed } from "../../prisma/seed/index";
import { DEMO_PLAYERS } from "../../prisma/seed/players.seed";
import { DEMO_TEAMS } from "../../prisma/seed/teams.seed";
import { createTestPrisma, TEST_DATABASE_URL } from "../fixtures/test-db";

describe("PostgreSQL Supplemental Constraints & Immutability", () => {
  let prisma: PrismaClient;
  const suffix = crypto.randomBytes(4).toString("hex");
  const testUserId = crypto.randomUUID();
  const testMatchId = `constraint-test-${suffix}`;
  const testCycleId = crypto.randomUUID();
  const testInningsId = crypto.randomUUID();
  const testBallId = crypto.randomUUID();
  const testSubId = crypto.randomUUID();

  const indiaId = DEMO_TEAMS[0]!.id;
  const australiaId = DEMO_TEAMS[1]!.id;
  const strikerId = DEMO_PLAYERS[0]!.id;
  const nonStrikerId = DEMO_PLAYERS[2]!.id;
  const bowlerId = DEMO_PLAYERS[18]!.id;

  beforeAll(async () => {
    await runSeed(TEST_DATABASE_URL);
    prisma = createTestPrisma();
    await prisma.$connect();

    await prisma.user.create({
      data: {
        id: testUserId,
        email: `constraint-${suffix}@krikbuzz.test`,
        password_hash: "$argon2id$v=19$m=65536,t=3,p=1$c2FsdDEyMzQ1Njc4$hashvalue",
        name: "Constraint Tester",
        role: "fan",
      },
    });

    await prisma.match.create({
      data: {
        id: testMatchId,
        title: "Constraint Test Match",
        format: "T20",
        status: "live",
      },
    });

    await prisma.matchCycle.create({
      data: {
        id: testCycleId,
        match_id: testMatchId,
        cycle_no: 1,
        team_a: indiaId,
        team_b: australiaId,
        roster: { schemaVersion: 1 },
        rules_version: "t20-sim-v1",
        seed: "constraint-seed",
        start_seq: 1n,
      },
    });

    await prisma.innings.create({
      data: {
        id: testInningsId,
        cycle_id: testCycleId,
        innings_no: 1,
        batting_team: indiaId,
        bowling_team: australiaId,
        status: "live",
      },
    });

    await prisma.over.create({
      data: {
        cycle_id: testCycleId,
        innings: 1,
        over_no: 1,
        status: "open",
      },
    });

    await prisma.ball.create({
      data: {
        id: testBallId,
        match_id: testMatchId,
        cycle_id: testCycleId,
        innings: 1,
        over_no: 1,
        seq: 1n,
        delivery_in_over: 1,
        striker: strikerId,
        non_striker: nonStrikerId,
        bowler: bowlerId,
        bat_runs: 4,
        extras: 0,
        extra_type: null,
        is_legal: true,
        score: { runs: 4, wickets: 0, legalBalls: 1, overs: "0.1", runRate: 24 },
        occurred_at: new Date(),
      },
    });

    await prisma.pushSubscription.create({
      data: {
        id: testSubId,
        user_id: testUserId,
        match_id: testMatchId,
        endpoint_hash: `ep-${suffix}`,
        encrypted_data: "encrypted-payload",
      },
    });
  });

  afterAll(async () => {
    // Clean up in reverse dependency order (skipping immutable balls; delete test match children where allowed)
    await prisma.notificationDelivery.deleteMany({ where: { subscription_id: testSubId } });
    await prisma.pushSubscription.deleteMany({ where: { id: testSubId } });
    await prisma.commentary.deleteMany({ where: { ball_id: testBallId } });
    await prisma.inningsSummary.deleteMany({ where: { innings_id: testInningsId } });
    await prisma.prediction.deleteMany({ where: { cycle_id: testCycleId } });
    await prisma.leaderboardEntry.deleteMany({ where: { cycle_id: testCycleId } });
    await prisma.user.deleteMany({ where: { id: testUserId } });
    await prisma.$disconnect();
  });

  it("rejects duplicate normalized email and invalid role/name in users", async () => {
    await expect(
      prisma.$executeRaw`
        INSERT INTO users (id, email, password_hash, name, role)
        VALUES (gen_random_uuid(), ${`constraint-${suffix}@krikbuzz.test`}, 'hash', 'Dup', 'fan')
      `,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`
        INSERT INTO users (id, email, password_hash, name, role)
        VALUES (gen_random_uuid(), ${`badrole-${suffix}@krikbuzz.test`}, 'hash', 'Bad Role', 'superadmin')
      `,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`
        INSERT INTO users (id, email, password_hash, name, role)
        VALUES (gen_random_uuid(), ${`UPPER-${suffix}@krikbuzz.test`}, 'hash', 'Upper', 'fan')
      `,
    ).rejects.toThrow();
  });

  it("rejects invalid innings, over, and prediction bucket/status/points", async () => {
    await expect(
      prisma.$executeRaw`
        INSERT INTO innings (id, cycle_id, innings_no, batting_team, bowling_team)
        VALUES (gen_random_uuid(), ${testCycleId}::uuid, 3, ${indiaId}::uuid, ${australiaId}::uuid)
      `,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`
        INSERT INTO overs (id, cycle_id, innings, over_no, status)
        VALUES (gen_random_uuid(), ${testCycleId}::uuid, 1, 21, 'pending')
      `,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`
        INSERT INTO predictions (id, user_id, cycle_id, innings, over_no, bucket, status)
        VALUES (gen_random_uuid(), ${testUserId}::uuid, ${testCycleId}::uuid, 1, 1, '99+', 'pending')
      `,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`
        INSERT INTO predictions (id, user_id, cycle_id, innings, over_no, bucket, status, points)
        VALUES (gen_random_uuid(), ${testUserId}::uuid, ${testCycleId}::uuid, 1, 1, '0-5', 'pending', 10)
      `,
    ).rejects.toThrow();
  });

  it("enforces duplicate prediction prevention", async () => {
    await prisma.prediction.create({
      data: {
        user_id: testUserId,
        cycle_id: testCycleId,
        innings: 1,
        over_no: 1,
        bucket: "6-10",
        status: "pending",
      },
    });

    await expect(
      prisma.prediction.create({
        data: {
          user_id: testUserId,
          cycle_id: testCycleId,
          innings: 1,
          over_no: 1,
          bucket: "0-5",
          status: "pending",
        },
      }),
    ).rejects.toThrow();
  });

  it("enforces cross-match cycle FK, duplicate seq, and invalid extras on balls", async () => {
    await expect(
      prisma.$executeRaw`
        INSERT INTO balls (id, match_id, cycle_id, innings, over_no, seq, delivery_in_over, striker, non_striker, bowler, bat_runs, extras, extra_type, is_legal, score, occurred_at)
        VALUES (gen_random_uuid(), 'demo', ${testCycleId}::uuid, 1, 1, 999999, 2, ${strikerId}::uuid, ${nonStrikerId}::uuid, ${bowlerId}::uuid, 0, 0, NULL, true, '{}'::jsonb, now())
      `,
    ).rejects.toThrow();

    await expect(
      prisma.ball.create({
        data: {
          match_id: testMatchId,
          cycle_id: testCycleId,
          innings: 1,
          over_no: 1,
          seq: 1n,
          delivery_in_over: 2,
          striker: strikerId,
          non_striker: nonStrikerId,
          bowler: bowlerId,
          bat_runs: 1,
          extras: 0,
          is_legal: true,
          score: {},
          occurred_at: new Date(),
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.ball.create({
        data: {
          match_id: testMatchId,
          cycle_id: testCycleId,
          innings: 1,
          over_no: 1,
          seq: 2n,
          delivery_in_over: 2,
          striker: strikerId,
          non_striker: nonStrikerId,
          bowler: bowlerId,
          bat_runs: 0,
          extras: 1,
          extra_type: "wide",
          is_legal: true, // invalid: wide cannot be legal
          score: {},
          occurred_at: new Date(),
        },
      }),
    ).rejects.toThrow();
  });

  it("enforces immutable_balls trigger on UPDATE and DELETE", async () => {
    await expect(
      prisma.$executeRaw`UPDATE balls SET bat_runs = 6 WHERE id = ${testBallId}::uuid`,
    ).rejects.toThrow(/Committed deliveries are immutable/);

    await expect(
      prisma.$executeRaw`DELETE FROM balls WHERE id = ${testBallId}::uuid`,
    ).rejects.toThrow(/Committed deliveries are immutable/);
  });

  it("enforces leaderboard consistency, commentary uniqueness, ready summary 3-highlight check, and notification deduplication", async () => {
    await expect(
      prisma.$executeRaw`
        INSERT INTO leaderboard_entries (cycle_id, user_id, points, exact, close, misses, streak)
        VALUES (${testCycleId}::uuid, ${testUserId}::uuid, 99, 1, 0, 0, 1)
      `,
    ).rejects.toThrow();

    await prisma.commentary.create({
      data: { ball_id: testBallId, status: "ready", line: "Four runs!" },
    });
    await expect(
      prisma.commentary.create({
        data: { ball_id: testBallId, status: "ready", line: "Duplicate!" },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`
        INSERT INTO innings_summaries (id, innings_id, status, paragraph, highlights)
        VALUES (gen_random_uuid(), ${testInningsId}::uuid, 'ready', 'Summary', '[{"text":"one"}]'::jsonb)
      `,
    ).rejects.toThrow();

    await prisma.notificationDelivery.create({
      data: { subscription_id: testSubId, ball_id: testBallId },
    });
    await expect(
      prisma.notificationDelivery.create({
        data: { subscription_id: testSubId, ball_id: testBallId },
      }),
    ).rejects.toThrow();
  });
});
