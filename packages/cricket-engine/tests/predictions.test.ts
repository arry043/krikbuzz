import { describe, expect, it } from "vitest";
import {
  classifyOverBucket,
  computeAccuracyPercent,
  evaluateAchievements,
  scorePrediction,
  type PredictionBucketWire,
} from "../src/index";

describe("Prediction Scoring Engine (PICK-01..PICK-10)", () => {
  it("classifies over run boundaries accurately (0, 5, 6, 10, 11, 36+)", () => {
    expect(classifyOverBucket(0)).toBe("0-5");
    expect(classifyOverBucket(1)).toBe("0-5");
    expect(classifyOverBucket(4)).toBe("0-5");
    expect(classifyOverBucket(5)).toBe("0-5");
    expect(classifyOverBucket(6)).toBe("6-10");
    expect(classifyOverBucket(7)).toBe("6-10");
    expect(classifyOverBucket(10)).toBe("6-10");
    expect(classifyOverBucket(11)).toBe("11+");
    expect(classifyOverBucket(20)).toBe("11+");
    expect(classifyOverBucket(36)).toBe("11+");
    expect(classifyOverBucket(42)).toBe("11+");
    expect(() => classifyOverBucket(-1)).toThrow();
    expect(() => classifyOverBucket(1.5)).toThrow();
  });

  it("enforces the complete 3x3 scoring matrix (10 exact, 3 adjacent, 0 opposite)", () => {
    const cases: Array<[PredictionBucketWire, number, PredictionBucketWire, number]> = [
      ["0-5", 0, "0-5", 10],
      ["0-5", 5, "0-5", 10],
      ["0-5", 6, "6-10", 3],
      ["0-5", 11, "11+", 0],
      ["6-10", 5, "0-5", 3],
      ["6-10", 6, "6-10", 10],
      ["6-10", 10, "6-10", 10],
      ["6-10", 14, "11+", 3],
      ["11+", 3, "0-5", 0],
      ["11+", 10, "6-10", 3],
      ["11+", 11, "11+", 10],
      ["11+", 36, "11+", 10],
    ];

    for (const [picked, overRuns, expectedActual, expectedPoints] of cases) {
      const res = scorePrediction(picked, overRuns);
      expect(res.actualBucket).toBe(expectedActual);
      expect(res.points).toBe(expectedPoints);
      expect(res.outcome).toBe(
        expectedPoints === 10 ? "exact" : expectedPoints === 3 ? "close" : "miss",
      );
    }
  });

  it("computes accuracy percentages and evaluates achievement milestones", () => {
    expect(computeAccuracyPercent(0, 0)).toBeNull();
    expect(computeAccuracyPercent(3, 4)).toBe(75);
    expect(computeAccuracyPercent(1, 3)).toBe(33.3);

    const achievements = evaluateAchievements({
      totalSubmitted: 6,
      totalExact: 5,
      longestStreak: 3,
      totalPoints: 105,
    });
    const byId = Object.fromEntries(achievements.map((a) => [a.id, a]));
    expect(byId.first_pick?.earned).toBe(true);
    expect(byId.first_hit?.earned).toBe(true);
    expect(byId.three_in_a_row?.earned).toBe(true);
    expect(byId.five_in_a_row?.earned).toBe(false);
    expect(byId.century_club?.earned).toBe(true);
  });
});
