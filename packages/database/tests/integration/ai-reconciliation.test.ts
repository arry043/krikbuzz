import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createInningsInitialState } from "@krikbuzz/cricket-engine";
import {
  buildCommentaryFactPacket,
  commitNextDelivery,
  persistCommentaryResult,
  reconcileMissingAiWork,
  type PrismaClient,
} from "../../src/index";
import { runSeed } from "../../prisma/seed/index";
import { createTestPrisma, TEST_DATABASE_URL } from "../fixtures/test-db";

describe("PHASE-10 Commentary Persistence, Idempotency & Missing-Job Reconciliation", () => {
  let prisma: PrismaClient;
  const matchId = `ai-rec-${crypto.randomBytes(4).toString("hex")}`;
  let cycleId = "";

  beforeAll(async () => {
    await runSeed(TEST_DATABASE_URL);
    prisma = createTestPrisma();
    await prisma.$connect();

    const demoState = await prisma.matchState.findUnique({
      where: { match_id: "demo" },
      include: { ref_cycle_id: true },
    });
    if (!demoState) throw new Error("demo match not seeded");

    cycleId = crypto.randomUUID();
    await prisma.match.create({
      data: {
        id: matchId,
        title: "India vs Australia (AI Reconciliation Test)",
        format: "T20",
        status: "live",
      },
    });
    await prisma.matchCycle.create({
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

    const freshSnapshot = createInningsInitialState({
      roster: demoState.ref_cycle_id.roster as never,
      innings: 1,
      battingTeamId: demoState.ref_cycle_id.team_a,
      bowlingTeamId: demoState.ref_cycle_id.team_b,
      target: null,
    });

    await prisma.matchState.create({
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
    await prisma.$disconnect();
  });

  it("creates durable ai_commentary outbox intents, preserves historical facts, enforces conditional idempotency, and reconciles missing work", async () => {
    const b1 = await commitNextDelivery(prisma, { matchId, trigger: "manual" });
    const b2 = await commitNextDelivery(prisma, { matchId, trigger: "manual" });
    expect(b1.committed && b2.committed).toBe(true);

    const outboxCount = await prisma.outboxEvent.count({
      where: { match_id: matchId, destination: "ai", kind: "ai_commentary" },
    });
    expect(outboxCount).toBe(2);

    // Historical fact packet for ball 1 must retain ball 1 score, NOT ball 2 score
    const facts1 = await buildCommentaryFactPacket(prisma, matchId, 1);
    const facts2 = await buildCommentaryFactPacket(prisma, matchId, 2);
    expect(facts1).not.toBeNull();
    expect(facts2).not.toBeNull();
    expect(facts1!.scoreAfter.runs).toBe(b1.ball!.score.runs);

    // Conditional persistence: first "ready" write succeeds, second duplicate/fallback write is ignored
    const firstWrite = await persistCommentaryResult(prisma, {
      ballId: facts1!.ballId,
      matchId,
      cycleUuid: cycleId,
      cycleNo: 1,
      ballSeq: 1,
      line: "Validated AI commentary for ball 1.",
      status: "ready",
      model: "gemini:gemini-2.5-flash",
      validator: "commentary-validator-v1",
      evidence: { method: "ai" },
      attempts: 1,
      emitRealtime: true,
    });
    expect(firstWrite.updated).toBe(true);

    const duplicateWrite = await persistCommentaryResult(prisma, {
      ballId: facts1!.ballId,
      matchId,
      cycleUuid: cycleId,
      cycleNo: 1,
      ballSeq: 1,
      line: "Stale fallback should not overwrite.",
      status: "fallback",
      model: "deterministic",
      validator: "commentary-validator-v1",
      evidence: { method: "deterministic_fallback" },
      attempts: 1,
      emitRealtime: false,
    });
    expect(duplicateWrite.updated).toBe(false);

    // Simulate missed outbox enqueue for ball 2 and verify reconcileMissingAiWork restores it
    await prisma.outboxEvent.deleteMany({
      where: { event_key: `ai_commentary:${matchId}:2` },
    });
    const recon = await reconcileMissingAiWork(prisma, { matchId, limit: 20 });
    expect(recon.commentaryRequeued).toBe(1);
  });
});
