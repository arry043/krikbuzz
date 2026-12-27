import { beforeEach, describe, expect, it } from "vitest";
import type { Ball, MatchSummary } from "@krikbuzz/contracts";
import { useLiveMatchStore } from "../../src/features/live-match/stores/live-match.store";

function match(cycleId: number, lastSeq: number): MatchSummary {
  return {
    id: "demo",
    title: "India vs Australia",
    format: "T20",
    simulated: true,
    status: "live",
    cycleId,
    lastSeq,
    innings: 1,
    over: 1,
    battingTeam: "India",
    bowlingTeam: "Australia",
    striker: "Batter A",
    nonStriker: "Batter B",
    bowler: "Bowler X",
    target: null,
    requiredRunRate: null,
    score: { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", runRate: null },
    predictionWindow: null,
    updatedAt: new Date(0).toISOString(),
  };
}

describe("live match result banner", () => {
  beforeEach(() => {
    useLiveMatchStore.setState({
      match: match(1, 10),
      appliedSeq: 10,
      resultBanner: "India won by 5 wickets",
      recentBalls: [],
    });
  });

  it("clears a previous-cycle banner when a new cycle snapshot arrives", () => {
    useLiveMatchStore.getState().initializeSnapshot(match(2, 11), [], null);
    expect(useLiveMatchStore.getState().resultBanner).toBeNull();
  });

  it("clears a previous-cycle banner when a new-cycle ball arrives", () => {
    const ball = {
      seq: 11,
      cycleId: 2,
      innings: 1,
      over: 1,
      striker: "Batter A",
      nonStriker: "Batter B",
      bowler: "Bowler X",
      score: { runs: 1, wickets: 0, legalBalls: 1, overs: "0.1", runRate: 6 },
      timestamp: new Date(0).toISOString(),
    } as unknown as Ball;
    useLiveMatchStore.getState().applyBall(ball);
    expect(useLiveMatchStore.getState().resultBanner).toBeNull();
  });
});
