import { describe, expect, it } from "vitest";
import {
  applyDelivery,
  computeEconomy,
  computeRequiredRunRate,
  computeStrikeRate,
  createInningsInitialState,
  scorePrediction,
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
        expect(res.delivery.score.wickets).toBe(0);
        expect(res.delivery.score.runs).toBe(item.addRuns);
        expect(res.delivery.score.legalBalls).toBe(expectedLegal);
        expect(res.delivery.score.overs).toBe(
          Math.floor(expectedLegal / 6) + "." + (expectedLegal % 6),
        );
        expect(res.delivery.score.runRate).toBe(
          expectedLegal ? Number(((item.addRuns * 6) / expectedLegal).toFixed(2)) : null,
        );
      });
    }
  }

  const dot = makeLegal(0);
  const sixth = { ...freshBase, legalBalls: 5, legalInOver: 5, overAttempts: 5 };
  const free = { ...freshBase, freeHit: true };
  const noBall = { ...NO_BALL_FOUR, batRuns: 0 };
  const chase = { ...freshBase, innings: 2 as const, target: 150, runs: 149 };
  const play = (o: DeliveryOutcome, state = freshBase) => applyDelivery(state, TEST_ROSTER, o);
  const dismiss = (
    kind: NonNullable<DeliveryOutcome["wicket"]>["kind"],
    o = dot,
  ): DeliveryOutcome => ({ ...o, wicket: { kind, dismissedRole: "striker" } });
  const { strikerId: a, nonStrikerId: b } = freshBase;
  it("ENG-051 single", () => expect(play(makeLegal(1)).nextState.strikerId).toBe(b));
  it("ENG-052 double", () => expect(play(makeLegal(2)).nextState.strikerId).toBe(a));
  it("ENG-053 sixth single", () => expect(play(makeLegal(1), sixth).nextState.strikerId).toBe(a));
  it("ENG-054 sixth dot", () => expect(play(dot, sixth).nextState.strikerId).toBe(b));
  it("ENG-055 penalty", () => expect(play(WIDE).nextState.strikerId).toBe(a));
  it("ENG-056 running wide", () =>
    expect(play({ ...WIDE, wideRuns: 2, physicalRuns: 1 }).nextState.strikerId).toBe(b));
  it("ENG-057 no ball", () => expect(play(noBall).nextState.freeHit).toBe(true));
  it("ENG-058 carry", () => expect(play(WIDE, free).nextState.freeHit).toBe(true));
  it("ENG-059 clear", () => expect(play(dot, free).nextState.freeHit).toBe(false));
  it("ENG-060 free hit catch", () =>
    expect(play(dismiss("caught"), free)).toMatchObject({
      delivery: { isWicket: false, dismissal: null },
      nextState: { strikerId: a, wickets: 0 },
    }));
  it("ENG-061 free hit run-out", () =>
    expect(play(dismiss("run_out"), free).nextState.wickets).toBe(1));
  it("ENG-062 no ball bowled", () =>
    expect(play(dismiss("bowled", noBall))).toMatchObject({
      delivery: { isWicket: false },
      nextState: { wickets: 0, freeHit: true },
    }));
  it("ENG-063 stumped wide", () =>
    expect(play(dismiss("stumped", WIDE)).nextState).toMatchObject({ wickets: 1, legalBalls: 0 }));
  it("ENG-064 run-out", () => {
    const res = play({ ...dot, wicket: { kind: "run_out", dismissedRole: "nonStriker" } });
    expect(res.delivery.dismissal?.creditedBowlerId).toBeNull();
    expect(res.nextState.nonStrikerId).toBe("ind-3");
  });
  it("ENG-065 caught", () =>
    expect(play(dismiss("caught")).delivery.dismissal?.creditedBowlerId).toBe(freshBase.bowlerId));
  it("ENG-066 bye", () => expect(play(TWO_BYES).nextState.overBowlerConceded).toBe(0));
  it("ENG-067 leg bye", () => expect(play(LEG_BYE).nextState.overBowlerConceded).toBe(0));
  it("ENG-068 no ball six", () =>
    expect(play({ ...noBall, batRuns: 6 }).delivery).toMatchObject({ runs: 7, batRuns: 6 }));
  it("ENG-070 maiden", () => {
    let res = play(dot);
    for (let i = 1; i < 6; i++) res = play(dot, res.nextState);
    expect(res.isMaidenOver).toBe(true);
  });
  it("ENG-071 partnership", () =>
    expect(play(dismiss("bowled"), play(makeLegal(2)).nextState).nextState).toMatchObject({
      currentPartnershipBalls: 0,
      currentPartnershipRuns: 0,
      strikerId: "ind-3",
    }));
  it("ENG-072 all out", () => {
    let s = freshBase;
    for (let i = 0; i < 10; i++) {
      const r = play(dismiss("bowled"), s);
      expect(r.inningsCompleted).toBe(i === 9);
      s = r.nextState;
    }
  });
  it("ENG-073 winning wide", () =>
    expect(play(WIDE, chase)).toMatchObject({
      matchCompleted: true,
      matchResult: { outcome: "win", marginText: expect.stringContaining("10 wickets") },
      nextState: { legalBalls: 0 },
    }));
  it("ENG-074 tie", () =>
    expect(
      play(dot, { ...chase, over: 20, legalBalls: 119, legalInOver: 5 }).matchResult?.outcome,
    ).toBe("tie"));
  it("ENG-075 RRR", () => expect(computeRequiredRunRate(12, 8)).toBe(9));
  it("ENG-076 strike", () => expect(computeStrikeRate(30, 20)).toBe(150));
  it("ENG-077 economy", () => expect(computeEconomy(20, 15)).toBe(8));
  it("ENG-078 no denominator", () => expect(computeStrikeRate(0, 0)).toBeNull());
  for (const [i, bucket] of (["0-5", "6-10", "11+"] as const).entries()) {
    for (const [j, total] of [0, 5, 6, 10, 11, 36].entries()) {
      const award = [
        [10, 10, 3, 3, 0, 0],
        [3, 3, 10, 10, 3, 3],
        [0, 0, 3, 3, 10, 10],
      ][i]![j];
      it(`PICK-${String(i * 6 + j + 1).padStart(3, "0")} ${bucket} at ${total} awards ${award}`, () =>
        expect(scorePrediction(bucket, total).points).toBe(award));
    }
  }
});
