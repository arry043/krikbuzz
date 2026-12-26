import type {
  AppliedDeliveryResult,
  DeliveryOutcome,
  DismissalFact,
  MatchRoster,
  MatchSnapshotState,
  RosterPlayer,
} from "../domain/types";
import type { DeterministicRng } from "../generation/seeded-rng";
import { selectNextBowler } from "../rules/bowling";
import { computeRunRate, formatOvers } from "./rates";

function findPlayer(roster: MatchRoster, teamId: string, playerId: string): RosterPlayer {
  const team = roster.teams[teamId];
  const found = team?.players.find((p) => p.id === playerId);
  if (!found) {
    throw new Error(`Player ${playerId} not found in team ${teamId}`);
  }
  return found;
}

function getOrderedBatters(roster: MatchRoster, teamId: string): RosterPlayer[] {
  const team = roster.teams[teamId];
  if (!team) return [];
  return [...team.players].sort((a, b) => a.skill.battingOrder - b.skill.battingOrder);
}

function selectNextBatter(
  roster: MatchRoster,
  battingTeamId: string,
  dismissedIds: Set<string>,
  activeOtherId: string,
): RosterPlayer | null {
  const ordered = getOrderedBatters(roster, battingTeamId);
  return ordered.find((p) => !dismissedIds.has(p.id) && p.id !== activeOtherId) ?? null;
}

export function createInningsInitialState(params: {
  roster: MatchRoster;
  innings: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  target: number | null;
}): MatchSnapshotState {
  const batters = getOrderedBatters(params.roster, params.battingTeamId);
  if (batters.length < 2) {
    throw new Error(`Team ${params.battingTeamId} needs at least 2 batters`);
  }
  const bowler = selectNextBowler(params.roster, params.bowlingTeamId, null, {}, 1);

  return {
    schemaVersion: 1,
    innings: params.innings,
    over: 1,
    battingTeamId: params.battingTeamId,
    bowlingTeamId: params.bowlingTeamId,
    strikerId: batters[0]!.id,
    nonStrikerId: batters[1]!.id,
    bowlerId: bowler.id,
    lastBowlerId: null,
    freeHit: false,
    target: params.target,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    legalInOver: 0,
    overAttempts: 0,
    overRuns: 0,
    overBowlerConceded: 0,
    dismissedPlayerIds: [],
    bowlerLegalBalls: {},
    currentPartnershipRuns: 0,
    currentPartnershipBalls: 0,
    extras: {
      total: 0,
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
    },
  };
}

/**
 * Pure, immutable T20 cricket delivery reducer.
 * Never mutates prevState, never calls Math.random(), never reads system clock.
 */
export function applyDelivery(
  prevState: MatchSnapshotState,
  roster: MatchRoster,
  outcome: DeliveryOutcome,
  rng?: DeterministicRng,
): AppliedDeliveryResult {
  if (prevState.wickets >= 10 || prevState.legalBalls >= 120) {
    throw new Error("Cannot apply delivery to a completed innings.");
  }
  if (prevState.target !== null && prevState.runs >= prevState.target) {
    throw new Error("Cannot apply delivery after target has already been achieved.");
  }

  const striker = findPlayer(roster, prevState.battingTeamId, prevState.strikerId);
  const nonStriker = findPlayer(roster, prevState.battingTeamId, prevState.nonStrikerId);
  const bowler = findPlayer(roster, prevState.bowlingTeamId, prevState.bowlerId);
  const battingTeam = roster.teams[prevState.battingTeamId]!;
  const bowlingTeam = roster.teams[prevState.bowlingTeamId]!;

  const extras = outcome.wideRuns + outcome.noBallPenalty + outcome.byeRuns + outcome.legByeRuns;
  const totalRuns = outcome.batRuns + extras;

  const newRuns = prevState.runs + totalRuns;
  const newLegalBalls = prevState.legalBalls + (outcome.isLegal ? 1 : 0);
  const newLegalInOver = prevState.legalInOver + (outcome.isLegal ? 1 : 0);
  const newDeliveryInOver = prevState.overAttempts + 1;

  // Bowler attribution: byes and leg-byes are NOT charged to the bowler
  const bowlerConcededOnBall = outcome.batRuns + outcome.wideRuns + outcome.noBallPenalty;
  const newOverRuns = (prevState.overRuns ?? 0) + totalRuns;
  const newOverBowlerConceded = (prevState.overBowlerConceded ?? 0) + bowlerConcededOnBall;

  // Apply dismissal restrictions here as well as in the generator. Replays and
  // explicit outcomes must agree on wickets, replacements and partnerships.
  const candidate = outcome.wicket;
  const wicket =
    candidate?.kind === "run_out"
      ? candidate
      : prevState.freeHit || outcome.noBallPenalty > 0
        ? null
        : outcome.wideRuns > 0 && candidate?.kind !== "stumped" && candidate?.kind !== "hit_wicket"
          ? null
          : candidate;
  const dismissedSet = new Set(prevState.dismissedPlayerIds ?? []);
  let dismissalFact: DismissalFact | null = null;
  let newWickets = prevState.wickets;

  if (wicket) {
    const dismissedPlayer = wicket.dismissedRole === "nonStriker" ? nonStriker : striker;
    const isBowlerCredited = wicket.kind !== "run_out";
    dismissedSet.add(dismissedPlayer.id);
    newWickets += 1;
    dismissalFact = {
      kind: wicket.kind,
      batter: dismissedPlayer.name,
      dismissedPlayerId: dismissedPlayer.id,
      creditedBowler: isBowlerCredited ? bowler.name : null,
      creditedBowlerId: isBowlerCredited ? bowler.id : null,
      fielders: wicket.fielderName ? [wicket.fielderName] : [],
    };
  }

  // Update bowler legal ball tally
  const nextBowlerLegalBalls: Record<string, number> = {
    ...(prevState.bowlerLegalBalls ?? {}),
    [bowler.id]: (prevState.bowlerLegalBalls?.[bowler.id] ?? 0) + (outcome.isLegal ? 1 : 0),
  };

  // Free-hit state transitions:
  // - no_ball activates freeHit for the next delivery
  // - wide preserves existing freeHit
  // - any legal delivery clears freeHit
  const nextFreeHit =
    outcome.extraType === "no_ball"
      ? true
      : outcome.extraType === "wide"
        ? prevState.freeHit
        : false;

  // Check innings & match completion
  const chaseAchieved = prevState.target !== null && newRuns >= prevState.target;
  const allOut = newWickets >= 10;
  const oversExhausted = newLegalBalls >= roster.oversPerInnings * 6;
  const inningsCompleted = chaseAchieved || allOut || oversExhausted;

  const overCompleted = newLegalInOver === 6;
  const isMaidenOver = overCompleted && newOverBowlerConceded === 0;

  // Strike rotation & batter replacement
  let nextStrikerId = prevState.strikerId;
  let nextNonStrikerId = prevState.nonStrikerId;

  if (wicket && !inningsCompleted) {
    const survivingId =
      wicket.dismissedRole === "nonStriker" ? prevState.strikerId : prevState.nonStrikerId;
    const incoming = selectNextBatter(roster, prevState.battingTeamId, dismissedSet, survivingId);
    if (incoming) {
      if (wicket.dismissedRole === "nonStriker") {
        nextNonStrikerId = incoming.id;
      } else {
        nextStrikerId = incoming.id;
      }
    }
  }

  // Physical runs exchange ends (boundaries = 0 physical runs)
  if (!inningsCompleted && outcome.physicalRuns % 2 === 1) {
    const tmp = nextStrikerId;
    nextStrikerId = nextNonStrikerId;
    nextNonStrikerId = tmp;
  }

  // End-of-over strike exchange & next bowler selection
  let nextOver = prevState.over;
  let nextBowlerId = prevState.bowlerId;
  let nextLastBowlerId = prevState.lastBowlerId ?? null;
  let nextLegalInOver = newLegalInOver;
  let nextOverAttempts = newDeliveryInOver;
  let nextOverRunsReset = newOverRuns;
  let nextOverBowlerConcededReset = newOverBowlerConceded;

  if (overCompleted && !inningsCompleted) {
    const tmp = nextStrikerId;
    nextStrikerId = nextNonStrikerId;
    nextNonStrikerId = tmp;

    nextOver = prevState.over + 1;
    nextLastBowlerId = prevState.bowlerId;
    const nextBowler = selectNextBowler(
      roster,
      prevState.bowlingTeamId,
      prevState.bowlerId,
      nextBowlerLegalBalls,
      nextOver,
      rng,
    );
    nextBowlerId = nextBowler.id;
    nextLegalInOver = 0;
    nextOverAttempts = 0;
    nextOverRunsReset = 0;
    nextOverBowlerConcededReset = 0;
  }

  // Match result calculation (when innings 2 completes)
  let matchCompleted = false;
  let matchResult: AppliedDeliveryResult["matchResult"] = null;

  if (prevState.innings === 2 && inningsCompleted && prevState.target !== null) {
    matchCompleted = true;
    const firstInningsRuns = prevState.target - 1;
    if (newRuns >= prevState.target) {
      const wicketsRemaining = 10 - newWickets;
      matchResult = {
        outcome: "win",
        winnerTeamId: battingTeam.id,
        winnerName: battingTeam.name,
        marginText: `${battingTeam.name} won by ${wicketsRemaining} wicket${wicketsRemaining === 1 ? "" : "s"}`,
      };
    } else if (newRuns === firstInningsRuns) {
      matchResult = {
        outcome: "tie",
        winnerTeamId: null,
        winnerName: null,
        marginText: "Match tied",
      };
    } else {
      const marginRuns = firstInningsRuns - newRuns;
      matchResult = {
        outcome: "win",
        winnerTeamId: bowlingTeam.id,
        winnerName: bowlingTeam.name,
        marginText: `${bowlingTeam.name} won by ${marginRuns} run${marginRuns === 1 ? "" : "s"}`,
      };
    }
  }

  const prevExtras = prevState.extras ?? {
    total: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
  };

  const nextExtras = {
    total: prevExtras.total + extras,
    wides: prevExtras.wides + outcome.wideRuns,
    noBalls: prevExtras.noBalls + outcome.noBallPenalty,
    byes: prevExtras.byes + outcome.byeRuns,
    legByes: prevExtras.legByes + outcome.legByeRuns,
  };

  const scoreFact = {
    runs: newRuns,
    wickets: newWickets,
    legalBalls: newLegalBalls,
    overs: formatOvers(newLegalBalls),
    runRate: computeRunRate(newRuns, newLegalBalls),
  };

  const nextState: MatchSnapshotState = {
    schemaVersion: 1,
    innings: prevState.innings,
    over: nextOver,
    battingTeamId: prevState.battingTeamId,
    bowlingTeamId: prevState.bowlingTeamId,
    strikerId: nextStrikerId,
    nonStrikerId: nextNonStrikerId,
    bowlerId: nextBowlerId,
    lastBowlerId: nextLastBowlerId,
    freeHit: nextFreeHit,
    target: prevState.target,
    runs: newRuns,
    wickets: newWickets,
    legalBalls: newLegalBalls,
    legalInOver: nextLegalInOver,
    overAttempts: nextOverAttempts,
    overRuns: nextOverRunsReset,
    overBowlerConceded: nextOverBowlerConcededReset,
    dismissedPlayerIds: Array.from(dismissedSet),
    bowlerLegalBalls: nextBowlerLegalBalls,
    currentPartnershipRuns: wicket ? 0 : (prevState.currentPartnershipRuns ?? 0) + totalRuns,
    currentPartnershipBalls: wicket
      ? 0
      : (prevState.currentPartnershipBalls ?? 0) + (outcome.isLegal ? 1 : 0),
    extras: nextExtras,
  };

  return {
    nextState,
    delivery: {
      innings: prevState.innings,
      over: prevState.over,
      ball: newLegalInOver,
      deliveryInOver: newDeliveryInOver,
      strikerId: striker.id,
      strikerName: striker.name,
      nonStrikerId: nonStriker.id,
      nonStrikerName: nonStriker.name,
      bowlerId: bowler.id,
      bowlerName: bowler.name,
      runs: totalRuns,
      batRuns: outcome.batRuns,
      extras,
      extraType: outcome.extraType,
      isLegal: outcome.isLegal,
      isWicket: wicket !== null,
      dismissal: dismissalFact,
      shot: outcome.shot,
      score: scoreFact,
    },
    overRunsTotal: newOverRuns,
    overLegalBalls: newLegalInOver,
    overCompleted,
    isMaidenOver,
    inningsCompleted,
    matchCompleted,
    matchResult,
  };
}
