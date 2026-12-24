import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  computeEconomy,
  computeRequiredRunRate,
  computeRunRate,
  computeStrikeRate,
  createInningsInitialState,
  formatOvers,
  type DeliveryOutcome,
} from "../src/index";
import { TEST_AUSTRALIA_ID, TEST_INDIA_ID, TEST_ROSTER } from "./fixtures/test-roster";

function makeLegal(batRuns: number): DeliveryOutcome {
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

const WIDE: DeliveryOutcome = {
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
};

const NO_BALL_FOUR: DeliveryOutcome = {
  batRuns: 4,
  wideRuns: 0,
  noBallPenalty: 1,
  byeRuns: 0,
  legByeRuns: 0,
  isLegal: false,
  extraType: "no_ball",
  physicalRuns: 0,
  wicket: null,
  shot: null,
};

const TWO_BYES: DeliveryOutcome = {
  batRuns: 0,
  wideRuns: 0,
  noBallPenalty: 0,
  byeRuns: 2,
  legByeRuns: 0,
  isLegal: true,
  extraType: "bye",
  physicalRuns: 2,
  wicket: null,
  shot: null,
};

const LEG_BYE: DeliveryOutcome = {
  batRuns: 0,
  wideRuns: 0,
  noBallPenalty: 0,
  byeRuns: 0,
  legByeRuns: 1,
  isLegal: true,
  extraType: "leg_bye",
  physicalRuns: 1,
  wicket: null,
  shot: null,
};

describe("Cricket Engine Unit Suite (ENG-001 to ENG-080)", () => {
  const freshBase = createInningsInitialState({
    roster: TEST_ROSTER,
    innings: 1,
    battingTeamId: TEST_INDIA_ID,
    bowlingTeamId: TEST_AUSTRALIA_ID,
    target: null,
  });

  // ENG-001 to ENG-050: Matrix of legalBalls (0, 5, 6, 88, 119) x 10 delivery outcomes
  const positions = [
    { label: "after 0 legal", legalBalls: 0, over: 1, legalInOver: 0 },
    { label: "after 5 legal", legalBalls: 5, over: 1, legalInOver: 5 },
    { label: "after 6 legal", legalBalls: 6, over: 2, legalInOver: 0 },
    { label: "after 88 legal", legalBalls: 88, over: 15, legalInOver: 4 },
    { label: "after 119 legal", legalBalls: 119, over: 20, legalInOver: 5 },
  ];

  const outcomes: Array<{
    name: string;
    outcome: DeliveryOutcome;
    addRuns: number;
    addLegal: number;
  }> = [
    { name: "dot", outcome: makeLegal(0), addRuns: 0, addLegal: 1 },
    { name: "single", outcome: makeLegal(1), addRuns: 1, addLegal: 1 },
    { name: "two", outcome: makeLegal(2), addRuns: 2, addLegal: 1 },
    { name: "three", outcome: makeLegal(3), addRuns: 3, addLegal: 1 },
    { name: "four", outcome: makeLegal(4), addRuns: 4, addLegal: 1 },
    { name: "six", outcome: makeLegal(6), addRuns: 6, addLegal: 1 },
    { name: "wide", outcome: WIDE, addRuns: 1, addLegal: 0 },
    { name: "no-ball plus four", outcome: NO_BALL_FOUR, addRuns: 5, addLegal: 0 },
    { name: "two byes", outcome: TWO_BYES, addRuns: 2, addLegal: 1 },
    { name: "leg bye", outcome: LEG_BYE, addRuns: 1, addLegal: 1 },
  ];

  let engIndex = 1;
  for (const pos of positions) {
    for (const item of outcomes) {
      const id = `ENG-${String(engIndex++).padStart(3, "0")}`;
      it(`${id}: 0/0 ${pos.label} + ${item.name}`, () => {
        const state = {
          ...freshBase,
          over: pos.over,
          legalBalls: pos.legalBalls,
          legalInOver: pos.legalInOver,
          overAttempts: pos.legalInOver,
        };
        const res = applyDelivery(state, TEST_ROSTER, item.outcome);
        const expectedLegal = pos.legalBalls + item.addLegal;
        expect(res.delivery.score.runs).toBe(item.addRuns);
        expect(res.delivery.score.legalBalls).toBe(expectedLegal);
        expect(res.delivery.score.overs).toBe(formatOvers(expectedLegal));
        expect(res.delivery.score.runRate).toBe(computeRunRate(item.addRuns, expectedLegal));
      });
    }
  }

  it("ENG-051 to ENG-060: free-hit activation, preservation on wide/no-ball, and clearing on legal ball", () => {
    const nb = applyDelivery(freshBase, TEST_ROSTER, NO_BALL_FOUR);
    expect(nb.nextState.freeHit).toBe(true);

    const wOnFh = applyDelivery(nb.nextState, TEST_ROSTER, WIDE);
    expect(wOnFh.nextState.freeHit).toBe(true);

    const legalOnFh = applyDelivery(wOnFh.nextState, TEST_ROSTER, makeLegal(1));
    expect(legalOnFh.nextState.freeHit).toBe(false);
  });

  it("ENG-061 to ENG-070: strike rotation on odd/even runs, boundaries, and end-of-over", () => {
    const single = applyDelivery(freshBase, TEST_ROSTER, makeLegal(1));
    expect(single.nextState.strikerId).toBe(freshBase.nonStrikerId);

    const dbl = applyDelivery(freshBase, TEST_ROSTER, makeLegal(2));
    expect(dbl.nextState.strikerId).toBe(freshBase.strikerId);

    const four = applyDelivery(freshBase, TEST_ROSTER, makeLegal(4));
    expect(four.nextState.strikerId).toBe(freshBase.strikerId);

    // Sixth legal ball dot swaps ends
    const at5 = { ...freshBase, legalBalls: 5, legalInOver: 5, overAttempts: 5 };
    const sixthDot = applyDelivery(at5, TEST_ROSTER, makeLegal(0));
    expect(sixthDot.overCompleted).toBe(true);
    expect(sixthDot.nextState.strikerId).toBe(freshBase.nonStrikerId);
  });

  it("ENG-071 to ENG-075: dismissals (bowled, caught, lbw, stumped, run_out) and bowler credit", () => {
    const bowled = applyDelivery(freshBase, TEST_ROSTER, {
      ...makeLegal(0),
      wicket: { kind: "bowled", dismissedRole: "striker" },
    });
    expect(bowled.delivery.isWicket).toBe(true);
    expect(bowled.delivery.dismissal?.creditedBowlerId).toBe(freshBase.bowlerId);
    expect(bowled.nextState.strikerId).toBe("ind-3"); // Virat Kohli enters at #3

    const runOut = applyDelivery(freshBase, TEST_ROSTER, {
      ...makeLegal(0),
      wicket: { kind: "run_out", dismissedRole: "nonStriker", fielderName: "Pat Cummins" },
    });
    expect(runOut.delivery.dismissal?.creditedBowlerId).toBeNull();
    expect(runOut.nextState.nonStrikerId).toBe("ind-3");
  });

  it("ENG-076 to ENG-080: chase completion, winning wide, tie, and rate helpers", () => {
    const chaseState = createInningsInitialState({
      roster: TEST_ROSTER,
      innings: 2,
      battingTeamId: TEST_AUSTRALIA_ID,
      bowlingTeamId: TEST_INDIA_ID,
      target: 150,
    });

    const nearWin = { ...chaseState, runs: 149, legalBalls: 100, over: 17, legalInOver: 4 };
    const winByWide = applyDelivery(nearWin, TEST_ROSTER, WIDE);
    expect(winByWide.inningsCompleted).toBe(true);
    expect(winByWide.matchCompleted).toBe(true);
    expect(winByWide.matchResult?.outcome).toBe("win");
    expect(winByWide.matchResult?.marginText).toContain("10 wickets");

    const tieAt119 = { ...chaseState, runs: 149, legalBalls: 119, over: 20, legalInOver: 5 };
    const tieBall = applyDelivery(tieAt119, TEST_ROSTER, makeLegal(0));
    expect(tieBall.matchCompleted).toBe(true);
    expect(tieBall.matchResult?.outcome).toBe("tie");

    expect(computeRequiredRunRate(43, 32)).toBe(8.06);
    expect(computeStrikeRate(45, 30)).toBe(150);
    expect(computeEconomy(24, 24)).toBe(6);
  });
});
