import type { MatchRoster, RosterPlayer } from "../domain/types";
import type { DeterministicRng } from "../generation/seeded-rng";

export const MAX_LEGAL_BALLS_PER_BOWLER_T20 = 24;

export function getEligibleBowlers(roster: MatchRoster, bowlingTeamId: string): RosterPlayer[] {
  const team = roster.teams[bowlingTeamId];
  if (!team) return [];
  return team.players.filter((p) => p.skill.bowlingEligible);
}

/**
 * Selects the next bowler for an upcoming over in T20:
 * - Must be bowlingEligible
 * - Cannot bowl consecutive overs (id !== lastBowlerId)
 * - Cannot exceed 24 legal balls (4 overs)
 * - Weights by remaining quota so greedy exhaustion cannot trap the final overs
 */
export function selectNextBowler(
  roster: MatchRoster,
  bowlingTeamId: string,
  lastBowlerId: string | null | undefined,
  bowlerLegalBalls: Record<string, number>,
  overNo: number,
  rng?: DeterministicRng,
): RosterPlayer {
  const eligible = getEligibleBowlers(roster, bowlingTeamId);
  const candidates = eligible.filter((p) => {
    const bowled = bowlerLegalBalls[p.id] ?? 0;
    return p.id !== lastBowlerId && bowled < MAX_LEGAL_BALLS_PER_BOWLER_T20;
  });

  if (candidates.length === 0) {
    // Fallback: relax consecutive-over check only if roster has fewer than 2 remaining quota bowlers
    const withQuota = eligible.filter(
      (p) => (bowlerLegalBalls[p.id] ?? 0) < MAX_LEGAL_BALLS_PER_BOWLER_T20,
    );
    if (withQuota.length > 0) return withQuota[0]!;
    if (eligible.length > 0) return eligible[0]!;
    throw new Error(`No eligible bowlers found for team ${bowlingTeamId}`);
  }

  const isPowerplayOrDeath = overNo <= 6 || overNo >= 16;

  // Score candidates by remaining quota (prevents dead-end) + phase style preference
  const scored = candidates.map((p) => {
    const remaining = MAX_LEGAL_BALLS_PER_BOWLER_T20 - (bowlerLegalBalls[p.id] ?? 0);
    const styleBoost = isPowerplayOrDeath
      ? p.skill.bowlingType === "pace"
        ? 1.35
        : 0.85
      : p.skill.bowlingType === "spin"
        ? 1.35
        : 0.9;
    return {
      player: p,
      weight: remaining * styleBoost * (0.6 + p.skill.bowlingAbility * 0.6),
    };
  });

  if (!rng) {
    scored.sort((a, b) => b.weight - a.weight);
    return scored[0]!.player;
  }

  const total = scored.reduce((sum, s) => sum + s.weight, 0);
  let pick = rng.nextFloat() * total;
  for (const s of scored) {
    pick -= s.weight;
    if (pick <= 0) return s.player;
  }
  return scored[0]!.player;
}
