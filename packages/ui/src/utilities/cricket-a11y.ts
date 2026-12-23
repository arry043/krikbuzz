import type { ExtraType, PredictionBucket } from "@krikbuzz/contracts";

export interface BallOutcomeDescriptor {
  runs: number;
  batRuns: number;
  extras: number;
  extraType: ExtraType | null;
  isWicket: boolean;
  dismissalKind?: string | null;
}

/**
 * Formats the visual short chip label (e.g. "0", "4", "6", "W", "Wd", "Nb+4", "Wd+W").
 */
export function formatBallChipLabel(ball: BallOutcomeDescriptor): string {
  if (ball.extraType === "wide") {
    if (ball.isWicket) return "Wd+W";
    return ball.extras > 1 ? `Wd+${ball.extras - 1}` : "Wd";
  }
  if (ball.extraType === "no_ball") {
    if (ball.isWicket) return "Nb+W";
    return ball.batRuns > 0 ? `Nb+${ball.batRuns}` : "Nb";
  }
  if (ball.isWicket) return "W";
  if (ball.extraType === "bye") return ball.runs > 1 ? `B${ball.runs}` : "B";
  if (ball.extraType === "leg_bye") return ball.runs > 1 ? `Lb${ball.runs}` : "Lb";
  return String(ball.runs);
}

/**
 * Formats an accessible screen-reader label for any cricket delivery outcome.
 */
export function describeBallOutcome(ball: BallOutcomeDescriptor): string {
  const parts: string[] = [];

  if (ball.extraType === "wide") {
    parts.push(
      ball.extras === 1
        ? "One wide, ball to be rebowled"
        : `${ball.extras} wides, ball to be rebowled`,
    );
  } else if (ball.extraType === "no_ball") {
    if (ball.batRuns > 0) {
      parts.push(`No-ball plus ${ball.batRuns} ${ball.batRuns === 1 ? "run" : "runs"} off the bat`);
    } else {
      parts.push("No-ball, one extra run");
    }
  } else if (ball.extraType === "bye") {
    parts.push(`${ball.runs} ${ball.runs === 1 ? "bye" : "byes"}`);
  } else if (ball.extraType === "leg_bye") {
    parts.push(`${ball.runs} ${ball.runs === 1 ? "leg bye" : "leg byes"}`);
  } else if (ball.runs === 0 && !ball.isWicket) {
    parts.push("Dot ball");
  } else if (ball.runs === 4) {
    parts.push("Four runs, boundary");
  } else if (ball.runs === 6) {
    parts.push("Six runs");
  } else if (ball.runs > 0) {
    parts.push(`${ball.runs} ${ball.runs === 1 ? "run" : "runs"}`);
  }

  if (ball.isWicket) {
    const dismissal = ball.dismissalKind ? `, ${ball.dismissalKind.replace("_", " ")}` : "";
    parts.unshift(`Wicket${dismissal}`);
  }

  return parts.join(". ");
}

/**
 * Converts overs notation "14.4" into natural spoken cricket text ("14 overs and 4 balls").
 */
export function formatOversSpoken(overs: string): string {
  const [completedStr = "0", ballStr = "0"] = overs.split(".");
  const completed = Number(completedStr);
  const balls = Number(ballStr);
  const overWord = completed === 1 ? "over" : "overs";
  if (balls === 0) return `${completed} ${overWord}`;
  const ballWord = balls === 1 ? "ball" : "balls";
  return `${completed} ${overWord} and ${balls} ${ballWord}`;
}

/**
 * Formats a concise, polite score announcement string for screen readers.
 */
export function formatScoreAnnouncement(params: {
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  latestOutcome?: string;
}): string {
  const wicketPhrase = params.wickets === 1 ? "1 wicket" : `${params.wickets}`;
  const base = `${params.battingTeam} ${params.runs} for ${wicketPhrase} after ${formatOversSpoken(params.overs)}.`;
  return params.latestOutcome ? `${base} ${params.latestOutcome}.` : base;
}

/**
 * Maps wire bucket ("0-5", "6-10", "11+") to typographic UI display ("0–5", "6–10", "11+").
 */
export function formatBucketDisplay(bucket: PredictionBucket): string {
  if (bucket === "0-5") return "0–5";
  if (bucket === "6-10") return "6–10";
  return "11+";
}

export function formatNullableRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return "—";
  return rate.toFixed(2);
}
