import { createInningsInitialState, type MatchRoster } from "@krikbuzz/cricket-engine";
import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  commitNextDelivery,
  findBallsInRange,
  getMatchScorecard,
  type PrismaClient,
} from "../../src/index";
import { runSeed } from "../../prisma/seed/index";
import { createTestPrisma, TEST_DATABASE_URL } from "../fixtures/test-db";

describe("Authoritative Delivery Writer, Golden Fixture & Two-Cycle Rollover (SIM)", () => {
  let prisma: PrismaClient;
  const simMatchId = `sim-test-${crypto.randomBytes(4).toString("hex")}`;

  beforeAll(async () => {
    await runSeed(TEST_DATABASE_URL);
    prisma = createTestPrisma();
    await prisma.$connect();

    // Clone demo match fixture into an isolated matchId for deterministic simulation tests
    const demoState = await prisma.matchState.findUnique({
      where: { match_id: "demo" },
      include: { ref_cycle_id: true },
    });
    if (!demoState) throw new Error("demo match not seeded");

    const cycleId = crypto.randomUUID();
    await prisma.match.create({
      data: {
        id: simMatchId,
        title: "India vs Australia (Isolated Sim Test)",
        format: "T20",
        status: "live",
      },
    });
    await prisma.matchCycle.create({
      data: {
        id: cycleId,
        match_id: simMatchId,
        cycle_no: 1,
        team_a: demoState.ref_cycle_id.team_a,
        team_b: demoState.ref_cycle_id.team_b,
        roster: demoState.ref_cycle_id.roster as object,
        rules_version: "t20-sim-v1",
        seed: "phase15-replay-1",
        start_seq: 1n,
      },
    });
    await prisma.innings.create({
      data: {
        cycle_id: cycleId,
        innings_no: 1,
        batting_team: demoState.ref_cycle_id.team_a,
        bowling_team: demoState.ref_cycle_id.team_b,
        status: "live",
      },
    });
    await prisma.over.create({
      data: {
        cycle_id: cycleId,
        innings: 1,
        over_no: 1,
        status: "open",
      },
    });
    await prisma.matchState.create({
      data: {
        match_id: simMatchId,
        cycle_id: cycleId,
        last_seq: 0n,
        next_due_at: new Date(Date.now() - 1000),
        rng_position: 0n,
        snapshot: {
          ...createInningsInitialState({
            roster: demoState.ref_cycle_id.roster as unknown as MatchRoster,
            innings: 1,
            battingTeamId: demoState.ref_cycle_id.team_a,
            bowlingTeamId: demoState.ref_cycle_id.team_b,
            target: null,
          }),
        },
        window: { cycleId: 1, innings: 1, over: 1, status: "open" },
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("prevents duplicate scheduled deliveries when two writers contend for the same due time", async () => {
    await prisma.matchState.update({
      where: { match_id: simMatchId },
      data: { next_due_at: new Date(Date.now() - 500) },
    });

    const [r1, r2] = await Promise.all([
      commitNextDelivery(prisma, { matchId: simMatchId, trigger: "scheduled", intervalMs: 2500 }),
      commitNextDelivery(prisma, { matchId: simMatchId, trigger: "scheduled", intervalMs: 2500 }),
    ]);

    const committedCount = [r1, r2].filter((r) => r.committed).length;
    expect(committedCount).toBe(1);
  });

  it("executes two complete T20 match cycles end-to-end with continuous seq and reconciliation", async () => {
    let cyclesCompleted = 0;
    let totalBalls = 0;
    let lastSeq = 1;

    while (cyclesCompleted < 2 && totalBalls < 600) {
      const res = await commitNextDelivery(prisma, {
        matchId: simMatchId,
        trigger: "test",
        engineMode: "full_t20",
        intervalMs: 2500,
      });
      expect(res.committed).toBe(true);
      if (res.committed) {
        expect(res.seq).toBe(lastSeq + 1);
        lastSeq = res.seq;
        totalBalls += 1;
        if (res.matchCompleted) {
          cyclesCompleted += 1;
          expect(res.newCycleNo).toBe(cyclesCompleted + 1);
        }
      }
    }

    expect(cyclesCompleted).toBe(2);

    const state = await prisma.matchState.findUnique({
      where: { match_id: simMatchId },
      include: { ref_cycle_id: true },
    });
    expect(state?.ref_cycle_id.cycle_no).toBe(3);
    expect(Number(state?.last_seq)).toBe(lastSeq);

    const balls = await findBallsInRange(prisma, {
      matchId: simMatchId,
      sinceSeq: 0n,
      highWatermark: BigInt(lastSeq),
    });
    expect(balls.length).toBe(lastSeq);
    let scope = "";
    let runs = 0,
      wickets = 0,
      legalBalls = 0;
    for (const ball of balls) {
      const key = ball.cycleId + "/" + ball.innings;
      if (scope !== key) {
        scope = key;
        runs = wickets = legalBalls = 0;
      }
      runs += ball.batRuns + ball.extras;
      wickets += Number(ball.dismissal !== null);
      legalBalls += Number(ball.isLegal);
      expect(ball.score).toMatchObject({ runs, wickets, legalBalls });
    }
    for (let i = 0; i < balls.length; i++) {
      expect(balls[i]!.seq).toBe(i + 1);
    }

    // Verify scorecard reconciliation for cycle 1 & cycle 2
    const c1Card = await getMatchScorecard(prisma, simMatchId, 1);
    const c2Card = await getMatchScorecard(prisma, simMatchId, 2);
    expect(c1Card?.innings.length).toBe(2);
    expect(c2Card?.innings.length).toBe(2);
  }, 60_000);
});
