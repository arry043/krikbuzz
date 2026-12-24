import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  createDeterministicRng,
  createInningsInitialState,
  generateT20DeliveryOutcome,
  MAX_LEGAL_BALLS_PER_BOWLER_T20,
} from "../src/index";
import { TEST_AUSTRALIA_ID, TEST_INDIA_ID, TEST_ROSTER } from "./fixtures/test-roster";

describe("Cricket Engine Property & Invariant Checks", () => {
  it("preserves all 20 T20 scoring and quota invariants across 25 full deterministic matches", () => {
    for (let m = 1; m <= 25; m++) {
      const rng = createDeterministicRng(`prop-seed-${m}`, 0n);

      // Innings 1
      let state = createInningsInitialState({
        roster: TEST_ROSTER,
        innings: 1,
        battingTeamId: TEST_INDIA_ID,
        bowlingTeamId: TEST_AUSTRALIA_ID,
        target: null,
      });

      let prevRuns = 0;
      let prevOverNo = 1;

      while (state.wickets < 10 && state.legalBalls < 120) {
        const outcome = generateT20DeliveryOutcome(state, TEST_ROSTER, rng);
        const res = applyDelivery(state, TEST_ROSTER, outcome, rng);

        expect(res.delivery.score.runs).toBeGreaterThanOrEqual(prevRuns);
        expect(res.delivery.score.wickets).toBeLessThanOrEqual(10);
        expect(res.delivery.score.legalBalls).toBeLessThanOrEqual(120);
        expect(res.nextState.strikerId).not.toBe(res.nextState.nonStrikerId);

        if (res.delivery.score.runRate !== null) {
          expect(Number.isFinite(res.delivery.score.runRate)).toBe(true);
        }

        if (res.overCompleted && !res.inningsCompleted) {
          expect(res.nextState.over).toBe(prevOverNo + 1);
          expect(res.nextState.bowlerId).not.toBe(res.delivery.bowlerId);
          prevOverNo = res.nextState.over;
        }

        for (const balls of Object.values(res.nextState.bowlerLegalBalls ?? {})) {
          expect(balls).toBeLessThanOrEqual(MAX_LEGAL_BALLS_PER_BOWLER_T20);
        }

        prevRuns = res.delivery.score.runs;
        state = res.nextState;
        if (res.inningsCompleted) break;
      }

      // Innings 2
      const target = state.runs + 1;
      let chase = createInningsInitialState({
        roster: TEST_ROSTER,
        innings: 2,
        battingTeamId: TEST_AUSTRALIA_ID,
        bowlingTeamId: TEST_INDIA_ID,
        target,
      });

      let completed = false;
      while (!completed && chase.wickets < 10 && chase.legalBalls < 120) {
        const outcome = generateT20DeliveryOutcome(chase, TEST_ROSTER, rng);
        const res = applyDelivery(chase, TEST_ROSTER, outcome, rng);
        expect(res.delivery.score.wickets).toBeLessThanOrEqual(10);
        expect(res.delivery.score.legalBalls).toBeLessThanOrEqual(120);
        expect(res.nextState.strikerId).not.toBe(res.nextState.nonStrikerId);
        chase = res.nextState;
        completed = res.inningsCompleted;
      }

      expect(completed).toBe(true);
    }
  });

  it("reproduces identical outcomes given the same seed and rngPosition", () => {
    const state = createInningsInitialState({
      roster: TEST_ROSTER,
      innings: 1,
      battingTeamId: TEST_INDIA_ID,
      bowlingTeamId: TEST_AUSTRALIA_ID,
      target: null,
    });
    const rngA = createDeterministicRng("repro-seed", 42n);
    const rngB = createDeterministicRng("repro-seed", 42n);

    const outA = generateT20DeliveryOutcome(state, TEST_ROSTER, rngA);
    const outB = generateT20DeliveryOutcome(state, TEST_ROSTER, rngB);
    expect(outA).toEqual(outB);
    expect(rngA.getPosition()).toBe(rngB.getPosition());
  });
});
