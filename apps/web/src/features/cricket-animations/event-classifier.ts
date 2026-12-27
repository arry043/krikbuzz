import type { Ball } from "@krikbuzz/contracts";
import type { CricketEventKind } from "./animation-constants";

export interface ClassificationContext {
  isInitialHydration?: boolean;
  isHistoricalQuery?: boolean;
  isReconnectReplay?: boolean;
  isDocumentHidden?: boolean;
  isScoreboardVisible?: boolean;
  prefersReducedMotion?: boolean;
  animationsEnabled?: boolean;
  seenKeys?: Set<string>;
}

/**
 * Generates a stable deduplication key for a delivery attempt.
 */
export function getBallEventKey(
  ball: Pick<Ball, "matchId" | "cycleId" | "innings" | "seq">,
): string {
  return `${ball.matchId}:${ball.cycleId}:${ball.innings}:${ball.seq}`;
}

/**
 * Strictly classifies a committed live delivery into SIX, FOUR, WICKET, or null.
 *
 * Rules:
 * - WICKET takes priority if `ball.isWicket === true`.
 * - SIX triggers ONLY when `ball.batRuns === 6` (excludes overthrows/extras totaling 6).
 * - FOUR triggers ONLY when `ball.batRuns === 4` (excludes running/byes/leg-byes/wides totaling 4).
 */
export function classifyCricketBallEvent(
  ball: Pick<Ball, "isWicket" | "batRuns">,
): CricketEventKind | null {
  if (ball.isWicket) {
    return "WICKET";
  }
  if (ball.batRuns === 6) {
    return "SIX";
  }
  if (ball.batRuns === 4) {
    return "FOUR";
  }
  return null;
}

/**
 * Determines whether a live delivery should trigger a visual animation,
 * enforcing deduplication and all suppression rules.
 */
export function shouldTriggerCricketAnimation(
  ball: Ball | null | undefined,
  ctx: ClassificationContext,
): CricketEventKind | null {
  if (!ball) return null;
  if (ctx.isInitialHydration) return null;
  if (ctx.isHistoricalQuery) return null;
  if (ctx.isReconnectReplay) return null;
  if (ctx.isDocumentHidden) return null;
  if (ctx.isScoreboardVisible === false) return null;
  if (ctx.prefersReducedMotion) return null;
  if (ctx.animationsEnabled === false) return null;

  const eventKind = classifyCricketBallEvent(ball);
  if (!eventKind) return null;

  const key = getBallEventKey(ball);
  if (ctx.seenKeys) {
    if (ctx.seenKeys.has(key)) {
      return null;
    }
    ctx.seenKeys.add(key);
    // Bound seenKeys memory so long-running sessions never accumulate unbounded keys.
    if (ctx.seenKeys.size > 400) {
      const oldest = ctx.seenKeys.values().next().value;
      if (oldest !== undefined) {
        ctx.seenKeys.delete(oldest);
      }
    }
  }

  return eventKind;
}
