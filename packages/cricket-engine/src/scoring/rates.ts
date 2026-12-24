export function roundRate(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Formats legal ball count into cricket overs string (e.g. 95 -> "15.5", 96 -> "16.0").
 * Never uses floating-point arithmetic.
 */
export function formatOvers(legalBalls: number): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function computeRunRate(runs: number, legalBalls: number): number | null {
  if (legalBalls <= 0) {
    return null;
  }
  return roundRate((runs * 6) / legalBalls);
}

export function computeRequiredRunRate(
  runsNeeded: number,
  remainingLegalBalls: number,
): number | null {
  if (remainingLegalBalls <= 0) {
    return null;
  }
  if (runsNeeded <= 0) {
    return 0;
  }
  return roundRate((runsNeeded * 6) / remainingLegalBalls);
}

export function computeStrikeRate(runs: number, ballsFaced: number): number | null {
  if (ballsFaced <= 0) {
    return null;
  }
  return roundRate((runs * 100) / ballsFaced);
}

export function computeEconomy(runsConceded: number, legalBalls: number): number | null {
  if (legalBalls <= 0) {
    return null;
  }
  return roundRate((runsConceded * 6) / legalBalls);
}
