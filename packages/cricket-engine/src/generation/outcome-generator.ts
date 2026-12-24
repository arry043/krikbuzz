import type {
  DeliveryOutcome,
  DismissalKind,
  MatchRoster,
  MatchSnapshotState,
  ShotFact,
} from "../domain/types";
import type { DeterministicRng } from "./seeded-rng";

const SHOT_TYPES_BY_RUNS: Record<number, readonly string[]> = {
  0: ["Defensive block", "Leave", "Inside edge"],
  1: ["Push", "Flick", "Cut", "Drive"],
  2: ["Whip", "Cut", "Square drive", "Flick"],
  3: ["Cover drive", "Straight drive", "Pull"],
  4: ["Cover drive", "Pull", "Cut", "Straight drive", "Flick"],
  6: ["Lofted drive", "Pull", "Sweep", "Straight drive"],
};

const SHOT_DIRECTIONS_DEG = [15, 48, 82, 118, 155, 195, 232, 275, 315, 345] as const;

function buildShot(batRuns: number, rng: DeterministicRng): ShotFact {
  const choices = SHOT_TYPES_BY_RUNS[batRuns] ?? SHOT_TYPES_BY_RUNS[1]!;
  const typeIdx = Math.floor(rng.nextFloat() * choices.length);
  const dirIdx = Math.floor(rng.nextFloat() * SHOT_DIRECTIONS_DEG.length);
  const baseDistance = batRuns === 6 ? 78 : batRuns === 4 ? 62 : batRuns === 0 ? 12 : 34;
  const distance = Math.round(baseDistance + rng.nextFloat() * 24);
  return {
    type: choices[typeIdx],
    direction: SHOT_DIRECTIONS_DEG[dirIdx],
    distance,
  };
}

/**
 * PHASE-03 narrow legal-only outcome generator (no extras, no wickets).
 */
export function generateLegalOnlyOutcome(rng: DeterministicRng): DeliveryOutcome {
  const r = rng.nextFloat();
  let batRuns = 0;
  if (r < 0.32) batRuns = 0;
  else if (r < 0.66) batRuns = 1;
  else if (r < 0.77) batRuns = 2;
  else if (r < 0.79) batRuns = 3;
  else if (r < 0.93) batRuns = 4;
  else batRuns = 6;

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
    shot: buildShot(batRuns, rng),
  };
}

/**
 * PHASE-04 full weighted T20 delivery generator.
 * Adjusts weights by match phase (powerplay 1-6, middle 7-15, death 16-20),
 * player skill, wickets remaining, and free-hit legality.
 */
export function generateT20DeliveryOutcome(
  state: MatchSnapshotState,
  roster: MatchRoster,
  rng: DeterministicRng,
): DeliveryOutcome {
  const battingTeam = roster.teams[state.battingTeamId];
  const bowlingTeam = roster.teams[state.bowlingTeamId];
  const striker = battingTeam?.players.find((p) => p.id === state.strikerId);
  const bowler = bowlingTeam?.players.find((p) => p.id === state.bowlerId);

  const aggression = striker?.skill.battingAggression ?? 0.75;
  const batSkill = striker?.skill.battingAbility ?? 0.75;
  const bowlSkill = bowler?.skill.bowlingAbility ?? 0.75;

  const overNo = state.over;
  const isPowerplay = overNo <= 6;
  const isDeath = overNo >= 16;

  // Baseline weights (dot 30, 1: 31, 2: 10, 3: 1, 4: 13, 6: 7, wicket: 5, wide: 2, noball: 1)
  let wDot = 30 * (1 + (bowlSkill - batSkill) * 0.25);
  const wOne = 31;
  const wTwo = 10;
  const wThree = 1;
  let wFour = 13 * (isPowerplay ? 1.15 : isDeath ? 1.2 : 0.9) * (0.85 + aggression * 0.3);
  let wSix = 7 * (isDeath ? 1.45 : isPowerplay ? 1.0 : 0.85) * (0.8 + aggression * 0.4);
  let wWicket = 5 * (isDeath ? 1.25 : 0.95) * (1 + (bowlSkill - batSkill) * 0.35);
  const wWide = 2;
  const wNoBall = 1;
  const wBye = 0.6;
  const wLegBye = 1.4;

  // Free hit restricts dismissals to run-out only (much lower wicket rate)
  if (state.freeHit) {
    wWicket *= 0.25;
  }

  // Clamp non-negative
  wDot = Math.max(5, wDot);
  wFour = Math.max(4, wFour);
  wSix = Math.max(2, wSix);
  wWicket = Math.max(0.5, wWicket);

  const weights = [
    { key: "dot", w: wDot },
    { key: "single", w: wOne },
    { key: "double", w: wTwo },
    { key: "triple", w: wThree },
    { key: "four", w: wFour },
    { key: "six", w: wSix },
    { key: "wicket", w: wWicket },
    { key: "wide", w: wWide },
    { key: "no_ball", w: wNoBall },
    { key: "bye", w: wBye },
    { key: "leg_bye", w: wLegBye },
  ] as const;

  const totalWeight = weights.reduce((acc, item) => acc + item.w, 0);
  let pick = rng.nextFloat() * totalWeight;
  let chosen: (typeof weights)[number]["key"] = "dot";
  for (const item of weights) {
    pick -= item.w;
    if (pick <= 0) {
      chosen = item.key;
      break;
    }
  }

  const fielders = bowlingTeam?.players.filter((p) => p.id !== state.bowlerId) ?? [];
  const randomFielder =
    fielders.length > 0 ? fielders[Math.floor(rng.nextFloat() * fielders.length)]!.name : "Fielder";

  switch (chosen) {
    case "dot":
      return {
        batRuns: 0,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 0,
        wicket: null,
        shot: buildShot(0, rng),
      };
    case "single":
      return {
        batRuns: 1,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 1,
        wicket: null,
        shot: buildShot(1, rng),
      };
    case "double":
      return {
        batRuns: 2,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 2,
        wicket: null,
        shot: buildShot(2, rng),
      };
    case "triple":
      return {
        batRuns: 3,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 3,
        wicket: null,
        shot: buildShot(3, rng),
      };
    case "four":
      return {
        batRuns: 4,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 0,
        wicket: null,
        shot: buildShot(4, rng),
      };
    case "six":
      return {
        batRuns: 6,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 0,
        wicket: null,
        shot: buildShot(6, rng),
      };
    case "wide": {
      const extraWide = rng.nextFloat() < 0.12 ? 1 : 0;
      return {
        batRuns: 0,
        wideRuns: 1 + extraWide,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: false,
        extraType: "wide",
        physicalRuns: extraWide,
        wicket: null,
        shot: null,
      };
    }
    case "no_ball": {
      const nbRoll = rng.nextFloat();
      const batRuns = nbRoll < 0.45 ? 0 : nbRoll < 0.78 ? 1 : nbRoll < 0.92 ? 4 : 6;
      return {
        batRuns,
        wideRuns: 0,
        noBallPenalty: 1,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: false,
        extraType: "no_ball",
        physicalRuns: batRuns === 4 || batRuns === 6 ? 0 : batRuns,
        wicket: null,
        shot: buildShot(batRuns, rng),
      };
    }
    case "bye": {
      const byeRuns = rng.nextFloat() < 0.75 ? 1 : 2;
      return {
        batRuns: 0,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns,
        legByeRuns: 0,
        isLegal: true,
        extraType: "bye",
        physicalRuns: byeRuns,
        wicket: null,
        shot: null,
      };
    }
    case "leg_bye": {
      const legByeRuns = rng.nextFloat() < 0.8 ? 1 : 2;
      return {
        batRuns: 0,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns,
        isLegal: true,
        extraType: "leg_bye",
        physicalRuns: legByeRuns,
        wicket: null,
        shot: null,
      };
    }
    case "wicket": {
      if (state.freeHit) {
        return {
          batRuns: 0,
          wideRuns: 0,
          noBallPenalty: 0,
          byeRuns: 0,
          legByeRuns: 0,
          isLegal: true,
          extraType: null,
          physicalRuns: 0,
          wicket: {
            kind: "run_out",
            dismissedRole: "striker",
            fielderName: randomFielder,
          },
          shot: buildShot(0, rng),
        };
      }

      const wRoll = rng.nextFloat();
      let kind: DismissalKind = "caught";
      if (wRoll < 0.52) kind = "caught";
      else if (wRoll < 0.76) kind = "bowled";
      else if (wRoll < 0.88) kind = "lbw";
      else if (wRoll < 0.96) kind = "run_out";
      else kind = bowler?.skill.bowlingType === "spin" ? "stumped" : "caught";

      return {
        batRuns: 0,
        wideRuns: 0,
        noBallPenalty: 0,
        byeRuns: 0,
        legByeRuns: 0,
        isLegal: true,
        extraType: null,
        physicalRuns: 0,
        wicket: {
          kind,
          dismissedRole: "striker",
          fielderName:
            kind === "caught" || kind === "run_out" || kind === "stumped"
              ? randomFielder
              : undefined,
        },
        shot: kind === "caught" ? buildShot(0, rng) : null,
      };
    }
  }
}
