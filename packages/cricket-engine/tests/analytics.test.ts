import { describe, expect, it } from "vitest";
import {
  computeInningsAnalytics,
  computeManhattan,
  computeRollingMomentum,
  computeRunRateSeries,
  computeScoringDistribution,
  computeWagonWheel,
  computeWorm,
  type DeliveryAnalyticsInput,
} from "../src/index";

function makeBall(overrides: Partial<DeliveryAnalyticsInput>): DeliveryAnalyticsInput {
  return {
    seq: 1,
    cycleId: 1,
    innings: 1,
    overNo: 1,
    deliveryInOver: 1,
    strikerId: "p1",
    strikerName: "Batter A",
    bowlerId: "b1",
    bowlerName: "Bowler X",
    batRuns: 0,
    extras: 0,
    extraType: null,
    isLegal: true,
    dismissalKind: null,
    dismissedName: null,
    shot: null,
    totalRunsAfter: 0,
    wicketsAfter: 0,
    legalBallsAfter: 1,
    ...overrides,
  };
}

describe("PHASE-13 Deterministic Cricket Analytics Oracle (X2, X3, X4, X5)", () => {
  it("computes Manhattan with extras and partial-over labels accurately", () => {
    const balls: DeliveryAnalyticsInput[] = [
      makeBall({
        seq: 1,
        overNo: 1,
        deliveryInOver: 1,
        extras: 1,
        extraType: "wide",
        isLegal: false,
        totalRunsAfter: 1,
        legalBallsAfter: 0,
      }),
      makeBall({
        seq: 2,
        overNo: 1,
        deliveryInOver: 2,
        batRuns: 4,
        totalRunsAfter: 5,
        legalBallsAfter: 1,
      }),
      makeBall({
        seq: 3,
        overNo: 1,
        deliveryInOver: 3,
        batRuns: 1,
        extras: 1,
        extraType: "noball",
        isLegal: false,
        totalRunsAfter: 7,
        legalBallsAfter: 1,
      }),
      makeBall({
        seq: 4,
        overNo: 1,
        deliveryInOver: 4,
        batRuns: 1,
        totalRunsAfter: 8,
        legalBallsAfter: 2,
      }),
      makeBall({
        seq: 5,
        overNo: 1,
        deliveryInOver: 5,
        batRuns: 0,
        totalRunsAfter: 8,
        legalBallsAfter: 3,
      }),
      makeBall({
        seq: 6,
        overNo: 1,
        deliveryInOver: 6,
        batRuns: 6,
        totalRunsAfter: 14,
        legalBallsAfter: 4,
      }),
      makeBall({
        seq: 7,
        overNo: 1,
        deliveryInOver: 7,
        batRuns: 0,
        totalRunsAfter: 14,
        legalBallsAfter: 5,
      }),
      makeBall({
        seq: 8,
        overNo: 1,
        deliveryInOver: 8,
        batRuns: 2,
        totalRunsAfter: 16,
        legalBallsAfter: 6,
      }),
      makeBall({
        seq: 9,
        overNo: 2,
        deliveryInOver: 1,
        batRuns: 3,
        totalRunsAfter: 19,
        legalBallsAfter: 7,
      }),
    ];

    const manhattan = computeManhattan(balls);
    expect(manhattan).toHaveLength(2);
    expect(manhattan[0]).toMatchObject({
      over: 1,
      runs: 16,
      legalBalls: 6,
      attempts: 8,
      completed: true,
      partialLabel: null,
    });
    expect(manhattan[1]).toMatchObject({
      over: 2,
      runs: 3,
      legalBalls: 1,
      attempts: 1,
      completed: false,
      partialLabel: "Over 2 — 3 runs, 1 of 6 legal balls",
    });

    const worm = computeWorm(balls);
    expect(worm[0]).toMatchObject({ cumulativeRuns: 1, legalBalls: 0, isLegal: false });
    expect(worm[worm.length - 1]?.cumulativeRuns).toBe(19);
  });

  it("never outputs NaN/Infinity for undefined run rates and reconciles scoring distribution", () => {
    const balls: DeliveryAnalyticsInput[] = [
      makeBall({
        seq: 1,
        innings: 2,
        extras: 1,
        extraType: "wide",
        isLegal: false,
        totalRunsAfter: 1,
        legalBallsAfter: 0,
      }),
      makeBall({
        seq: 2,
        innings: 2,
        extras: 4,
        extraType: "bye",
        isLegal: true,
        totalRunsAfter: 5,
        legalBallsAfter: 1,
      }),
      makeBall({
        seq: 3,
        innings: 2,
        batRuns: 4,
        isLegal: true,
        totalRunsAfter: 9,
        legalBallsAfter: 2,
      }),
      makeBall({
        seq: 4,
        innings: 2,
        extras: 1,
        extraType: "no_ball",
        isLegal: false,
        totalRunsAfter: 10,
        legalBallsAfter: 2,
      }),
      makeBall({
        seq: 5,
        innings: 2,
        extras: 1,
        extraType: "leg_bye",
        isLegal: true,
        totalRunsAfter: 11,
        legalBallsAfter: 3,
      }),
    ];

    const rrr = computeRunRateSeries(balls, 150, 120);
    expect(rrr[0]?.currentRunRate).toBeNull();
    expect(rrr[0]?.requiredRunRate).toBe(7.45);

    const dist = computeScoringDistribution(balls);
    expect(dist.batterRuns.fours).toBe(1);
    expect(dist.batterRuns.totalBatRuns).toBe(4);
    expect(dist.extras.wides).toBe(1);
    expect(dist.extras.byes).toBe(4);
    expect(dist.extras.noBalls).toBe(1);
    expect(dist.extras.legByes).toBe(1);
    expect(dist.extras.totalExtras).toBe(7);
    expect(dist.extras.wides + dist.extras.noBalls + dist.extras.byes + dist.extras.legByes).toBe(
      dist.extras.totalExtras,
    );
    expect(dist.batterRuns.totalBatRuns + dist.extras.totalExtras).toBe(11);
  });

  it("preserves unknown shot directions and computes 12-legal-ball momentum", () => {
    const balls: DeliveryAnalyticsInput[] = [];
    let runs = 0;
    let legal = 0;
    for (let i = 1; i <= 14; i += 1) {
      const isWide = i === 5 || i === 10;
      const bat = isWide ? 0 : 1;
      const ext = isWide ? 1 : 0;
      runs += bat + ext;
      if (!isWide) legal += 1;
      balls.push(
        makeBall({
          seq: i,
          overNo: Math.floor((legal - (isWide ? 0 : 1)) / 6) + 1,
          deliveryInOver: i,
          batRuns: bat,
          extras: ext,
          extraType: isWide ? "wide" : null,
          isLegal: !isWide,
          shot: i === 2 ? { type: "drive", direction: 45, distance: 60 } : null,
          totalRunsAfter: runs,
          legalBallsAfter: legal,
        }),
      );
    }

    const wagon = computeWagonWheel(balls);
    expect(wagon.recordedCount).toBe(1);
    expect(wagon.unknownCount).toBe(11);

    const momentum = computeRollingMomentum(balls);
    expect(momentum[0]?.partial).toBe(true);
    expect(momentum[momentum.length - 1]?.partial).toBe(false);
    expect(momentum[momentum.length - 1]?.legalBallsInWindow).toBe(12);

    const full = computeInningsAnalytics(balls, null);
    expect(full.totalRuns).toBe(runs);
    expect(full.totalLegalBalls).toBe(12);
  });
});
