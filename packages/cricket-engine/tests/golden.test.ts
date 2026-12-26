import { describe, expect, it } from "vitest";
import { applyDelivery, createInningsInitialState, type DeliveryOutcome } from "../src/index";
import { TEST_AUSTRALIA_ID, TEST_INDIA_ID, TEST_ROSTER } from "./fixtures/test-roster";

function legalOutcome(batRuns: number): DeliveryOutcome {
  return {
    batRuns,
    wideRuns: 0,
    noBallPenalty: 0,
    byeRuns: 0,
    legByeRuns: 0,
    isLegal: true,
    extraType: null,
    physicalRuns: batRuns === 4 || batRuns === 6 ? 0 : batRuns,
    wicket: null,
    shot: null,
  };
}

describe("Mandatory Golden Scoring Fixture (145/4 at 15.5 -> wide -> six -> 152/4 at 16.0)", () => {
  it("ENG-079 transitions 145/4 at 15.5 + wide -> 146/4 at 15.5, then + six -> 152/4 at 16.0 (CRR 9.50)", () => {
    const base = createInningsInitialState({
      roster: TEST_ROSTER,
      innings: 1,
      battingTeamId: TEST_INDIA_ID,
      bowlingTeamId: TEST_AUSTRALIA_ID,
      target: null,
    });

    const stateAt15_5 = {
      ...base,
      over: 16,
      runs: 145,
      wickets: 4,
      legalBalls: 95,
      legalInOver: 5,
      overAttempts: 5,
      overRuns: 8,
      overBowlerConceded: 8,
    };

    const wideRes = applyDelivery(stateAt15_5, TEST_ROSTER, {
      batRuns: 0,
      wideRuns: 1,
      noBallPenalty: 0,
      byeRuns: 0,
      legByeRuns: 0,
      isLegal: false,
      extraType: "wide",
      physicalRuns: 0,
      wicket: null,
      shot: null,
    });

    expect(wideRes.delivery.score).toEqual({
      runs: 146,
      wickets: 4,
      legalBalls: 95,
      overs: "15.5",
      runRate: 9.22,
    });
    expect(wideRes.overCompleted).toBe(false);
    expect(wideRes.nextState.over).toBe(16);
    expect(wideRes.nextState.legalInOver).toBe(5);
    expect(wideRes.nextState.strikerId).toBe(stateAt15_5.strikerId);

    const sixRes = applyDelivery(wideRes.nextState, TEST_ROSTER, legalOutcome(6));

    expect(sixRes.delivery.score).toEqual({
      runs: 152,
      wickets: 4,
      legalBalls: 96,
      overs: "16.0",
      runRate: 9.5,
    });
    expect(sixRes.overCompleted).toBe(true);
    expect(sixRes.overRunsTotal).toBe(15);
    expect(sixRes.delivery.deliveryInOver).toBe(wideRes.delivery.deliveryInOver + 1);
    expect(sixRes.nextState.over).toBe(17);
    expect(sixRes.nextState.legalInOver).toBe(0);
    // Sixth legal ball rotates strike at over end
    expect(sixRes.nextState.strikerId).toBe(stateAt15_5.nonStrikerId);
  });
});
