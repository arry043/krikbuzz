import type { CommentaryFactPacket } from "./commentary.schema";

export function buildDeterministicBallLine(facts: CommentaryFactPacket): string {
  const {
    bowlerName,
    strikerName,
    batRuns,
    extras,
    extraType,
    totalRuns,
    isWicket,
    dismissalKind,
    dismissedBatterName,
    scoreAfter,
  } = facts;

  if (isWicket) {
    const batter = dismissedBatterName || strikerName;
    const kindText = dismissalKind ? dismissalKind.replace(/_/g, " ") : "out";
    const runSuffix =
      totalRuns > 0 ? ` (${totalRuns} ${totalRuns === 1 ? "run" : "runs"} completed).` : ".";
    return `WICKET! ${batter} is ${kindText} off ${bowlerName}${runSuffix} Score ${scoreAfter.runs}/${scoreAfter.wickets}.`;
  }

  if (extraType === "wide") {
    return extras > 1
      ? `Wide ball from ${bowlerName}, ${extras} extra runs added (${scoreAfter.runs}/${scoreAfter.wickets}).`
      : `Wide ball from ${bowlerName}, 1 extra run (${scoreAfter.runs}/${scoreAfter.wickets}).`;
  }

  if (extraType === "no_ball") {
    return batRuns > 0
      ? `No-ball by ${bowlerName}; ${strikerName} scores ${batRuns} off the bat (${totalRuns} total, ${scoreAfter.runs}/${scoreAfter.wickets}).`
      : `No-ball from ${bowlerName}, ${extras} extra run (${scoreAfter.runs}/${scoreAfter.wickets}).`;
  }

  if (extraType === "bye" || extraType === "leg_bye") {
    const label = extraType === "leg_bye" ? "leg bye" : "bye";
    return `${bowlerName} to ${strikerName}, ${totalRuns} ${label}${totalRuns === 1 ? "" : "s"} (${scoreAfter.runs}/${scoreAfter.wickets}).`;
  }

  if (batRuns === 6) {
    return `SIX! ${strikerName} sends ${bowlerName} for six runs (${scoreAfter.runs}/${scoreAfter.wickets}).`;
  }
  if (batRuns === 4) {
    return `FOUR! ${strikerName} scores four runs off ${bowlerName} (${scoreAfter.runs}/${scoreAfter.wickets}).`;
  }
  if (batRuns === 0) {
    return `Dot ball by ${bowlerName} to ${strikerName}, no run (${scoreAfter.runs}/${scoreAfter.wickets}).`;
  }

  return `${bowlerName} to ${strikerName}, ${batRuns} ${batRuns === 1 ? "run" : "runs"} (${scoreAfter.runs}/${scoreAfter.wickets}).`;
}
