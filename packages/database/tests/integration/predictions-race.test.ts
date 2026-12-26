import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createInningsInitialState } from "@krikbuzz/cricket-engine";
import {
  PredictionDomainError,
  commitNextDelivery,
  getMatchLeaderboard,
  getMyPredictionStats,
  getPredictionDistribution,
  reconcilePredictionsAndLeaderboard,
  settleCompletedOverPredictions,
  submitPredictionAtomic,
  voidUnsettledInningsPredictions,
  type PrismaClient,
} from "../../src/index";
import { runSeed } from "../../prisma/seed/index";
import { createTestPrisma, TEST_DATABASE_URL } from "../fixtures/test-db";

describe("Predictions Atomic Locking, Concurrency & Idempotent Settlement (PICK & RANK)", () => {
  let prismaA: PrismaClient;
  let prismaB: PrismaClient;
  const matchId = `pred-test-${crypto.randomBytes(4).toString("hex")}`;
  const fan1Id = crypto.randomUUID();
  const fan2Id = crypto.randomUUID();
  let cycleId = "";

  beforeAll(async () => {
    await runSeed(TEST_DATABASE_URL);
    prismaA = createTestPrisma();
    prismaB = createTestPrisma();
    await prismaA.$connect();
    await prismaB.$connect();

    const demoState = await prismaA.matchState.findUnique({
      where: { match_id: "demo" },
      include: { ref_cycle_id: true },
    });
    if (!demoState) throw new Error("demo match not seeded");

    await prismaA.user.createMany({
      data: [
        {
          id: fan1Id,
          email: `fan1-${matchId}@example.com`,
          password_hash: "argon2id$stub",
          name: "Pred Fan 1",
          role: "fan",
        },
        {
          id: fan2Id,
          email: `fan2-${matchId}@example.com`,
          password_hash: "argon2id$stub",
          name: "Pred Fan 2",
          role: "fan",
        },
      ],
    });

    cycleId = crypto.randomUUID();
    await prismaA.match.create({
      data: {
        id: matchId,
        title: "India vs Australia (Prediction Race Test)",
        format: "T20",
        status: "live",
      },
    });
    await prismaA.matchCycle.create({
      data: {
        id: cycleId,
        match_id: matchId,
        cycle_no: 1,
        team_a: demoState.ref_cycle_id.team_a,
        team_b: demoState.ref_cycle_id.team_b,
        roster: demoState.ref_cycle_id.roster as object,
        rules_version: "t20-sim-v1",
        seed: `${matchId}-cycle-1`,
        start_seq: 1n,
      },
    });
    await prismaA.innings.create({
      data: {
        cycle_id: cycleId,
        innings_no: 1,
        batting_team: demoState.ref_cycle_id.team_a,
        bowling_team: demoState.ref_cycle_id.team_b,
        status: "live",
      },
    });
    await prismaA.over.create({
      data: {
        cycle_id: cycleId,
        innings: 1,
        over_no: 1,
        status: "open",
        legal_balls: 0,
        runs: 0,
      },
    });
    const freshSnapshot = createInningsInitialState({
      roster: demoState.ref_cycle_id.roster as never,
      innings: 1,
      battingTeamId: demoState.ref_cycle_id.team_a,
      bowlingTeamId: demoState.ref_cycle_id.team_b,
      target: null,
    });

    await prismaA.matchState.create({
      data: {
        match_id: matchId,
        cycle_id: cycleId,
        last_seq: 0n,
        next_due_at: new Date(),
        rng_position: 0n,
        snapshot: freshSnapshot as unknown as object,
        window: { cycleId: 1, innings: 1, over: 1, status: "open" },
      },
    });
  });

  afterAll(async () => {
    await prismaA.$disconnect();
    await prismaB.$disconnect();
  });

  it("enforces stale cycle guard (Case E) and concurrent duplicate prevention (Case C & D)", async () => {
    // Case E: stale cycleId rejected
    await expect(
      submitPredictionAtomic(prismaA, {
        userId: fan1Id,
        matchId,
        innings: 1,
        over: 1,
        bucket: "6-10",
        cycleIdGuard: 999,
      }),
    ).rejects.toMatchObject({ code: "STALE_CYCLE", statusCode: 409 });

    // Case C: same fan submits simultaneously on two DB connections -> 1 succeeds, 1 DUPLICATE_PREDICTION
    const [r1, r2] = await Promise.allSettled([
      submitPredictionAtomic(prismaA, {
        userId: fan1Id,
        matchId,
        innings: 1,
        over: 1,
        bucket: "6-10",
        cycleIdGuard: 1,
      }),
      submitPredictionAtomic(prismaB, {
        userId: fan1Id,
        matchId,
        innings: 1,
        over: 1,
        bucket: "11+",
        cycleIdGuard: 1,
      }),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
    const rejected = [r1, r2].filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(PredictionDomainError);
    expect(((rejected[0] as PromiseRejectedResult).reason as PredictionDomainError).code).toBe(
      "DUPLICATE_PREDICTION",
    );

    // Case D: second fan submits for the same still-open over
    const fan2Pick = await submitPredictionAtomic(prismaB, {
      userId: fan2Id,
      matchId,
      innings: 1,
      over: 1,
      bucket: "0-5",
      cycleIdGuard: 1,
    });
    expect(fan2Pick.status).toBe("pending");
  });

  it("locks over on first attempted delivery (Case B)", async () => {
    const commitRes = await commitNextDelivery(prismaA, {
      matchId,
      trigger: "test",
      overrideOutcome: {
        batRuns: 0,
        wideRuns: 1,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        extraType: "wide",
        isLegal: false,
        wicket: null,
        shot: null,
        physicalRuns: 0,
      },
    });
    expect(commitRes.committed).toBe(true);
    if (!commitRes.committed) throw Error("wide not committed");
    expect(commitRes.ball).toMatchObject({ over: 1, isLegal: false, extraType: "wide" });

    // Over 1 must be locked on first attempted delivery regardless of legal/extra outcome!
    await expect(
      submitPredictionAtomic(prismaA, {
        userId: fan1Id,
        matchId,
        innings: 1,
        over: 1,
        bucket: "0-5",
      }),
    ).rejects.toMatchObject({ code: "PREDICTION_CLOSED", statusCode: 409 });

    // Over 2 should now be open for predictions
    const over2Pick = await submitPredictionAtomic(prismaA, {
      userId: fan1Id,
      matchId,
      innings: 1,
      over: 2,
      bucket: "6-10",
    });
    expect(over2Pick.over).toBe(2);
    expect(over2Pick.status).toBe("pending");

    const dist = await getPredictionDistribution(prismaA, {
      matchId,
      userId: fan1Id,
      cycleId: 1,
      innings: 1,
      over: 2,
    });
    expect(dist?.allowed).toBe(true);
    expect(dist?.data.total).toBe(1);
    expect(dist?.data.counts["6-10"]).toBe(1);
  });

  it("settles completed over idempotently, computes leaderboard & reconciles", async () => {
    // Finish Over 1 via deterministic deliveries until Over 2 begins
    let lastSeq = 1n;
    for (let i = 0; i < 12; i++) {
      const res = await commitNextDelivery(prismaA, {
        matchId,
        trigger: "test",
      });
      if (res.committed) lastSeq = BigInt(res.ball.seq);
      const over1 = await prismaA.over.findUnique({
        where: { cycle_id_innings_over_no: { cycle_id: cycleId, innings: 1, over_no: 1 } },
      });
      if (over1?.status === "settled") break;
    }

    const over1Final = await prismaA.over.findUniqueOrThrow({
      where: { cycle_id_innings_over_no: { cycle_id: cycleId, innings: 1, over_no: 1 } },
    });
    expect(over1Final.status).toBe("settled");

    // Check settled leaderboard has both fans ordered by points
    const lb = await getMatchLeaderboard(prismaA, {
      matchId,
      scope: "cycle",
      cycleId: 1,
    });
    expect(lb?.leaderboard.length).toBe(2);

    // Retry settlement manually inside transaction -> must be idempotent (0 newly settled, no double count)
    const retryResult = await prismaA.$transaction((tx) =>
      settleCompletedOverPredictions(tx, {
        matchId,
        cycleUuid: cycleId,
        cycleNo: 1,
        innings: 1,
        overNo: 1,
        overRuns: over1Final.runs,
        resolvedSeq: lastSeq,
        nextRevision: 10n,
      }),
    );
    expect(retryResult).toBe(0);

    const recon = await reconcilePredictionsAndLeaderboard(prismaA, {
      matchId,
      cycleId: 1,
    });
    expect(recon.mismatches).toEqual([]);

    // Void Over 2 pending prediction when innings ends early
    await prismaA.$transaction((tx) =>
      voidUnsettledInningsPredictions(tx, {
        cycleUuid: cycleId,
        innings: 1,
        resolvedSeq: lastSeq,
        settledAt: new Date(),
      }),
    );
    const stats = await getMyPredictionStats(prismaA, matchId, fan1Id);
    expect(stats?.totalSettled).toBe(1);
    expect(stats?.totalVoid).toBe(1);
  });
});
