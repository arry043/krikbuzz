import type {
  DeliveryAnalyticsInput,
  InningsAnalyticsResult,
  ManhattanOver,
  RollingMomentumPoint,
  RunRatePoint,
  ScoringDistribution,
  TurningPointEvidence,
  WagonWheelShot,
  WagonWheelSummary,
  WormPoint,
} from "./types";

function roundRate(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatOversFromLegal(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function computeManhattan(balls: DeliveryAnalyticsInput[]): ManhattanOver[] {
  const byOver = new Map<number, DeliveryAnalyticsInput[]>();
  for (const ball of balls) {
    const list = byOver.get(ball.overNo) ?? [];
    list.push(ball);
    byOver.set(ball.overNo, list);
  }

  const result: ManhattanOver[] = [];
  const sortedOvers = [...byOver.keys()].sort((a, b) => a - b);

  for (const overNo of sortedOvers) {
    const items = byOver.get(overNo) ?? [];
    let runs = 0;
    let legalBalls = 0;
    let wickets = 0;
    let startSeq = items[0]?.seq ?? 0;
    let endSeq = items[0]?.seq ?? 0;

    for (const item of items) {
      runs += item.batRuns + item.extras;
      if (item.isLegal) legalBalls += 1;
      if (item.dismissalKind) wickets += 1;
      if (item.seq < startSeq) startSeq = item.seq;
      if (item.seq > endSeq) endSeq = item.seq;
    }

    const completed = legalBalls >= 6;
    result.push({
      over: overNo,
      runs,
      legalBalls,
      attempts: items.length,
      wickets,
      completed,
      partialLabel: completed
        ? null
        : `Over ${overNo} — ${runs} runs, ${legalBalls} of 6 legal balls`,
      startSeq,
      endSeq,
    });
  }

  return result;
}

export function computeWorm(balls: DeliveryAnalyticsInput[]): WormPoint[] {
  return balls.map((ball, index) => ({
    seq: ball.seq,
    attemptIndex: index + 1,
    legalBalls: ball.legalBallsAfter,
    overs: formatOversFromLegal(ball.legalBallsAfter),
    cumulativeRuns: ball.totalRunsAfter,
    wickets: ball.wicketsAfter,
    isWicket: Boolean(ball.dismissalKind),
    isLegal: ball.isLegal,
  }));
}

export function computeRunRateSeries(
  balls: DeliveryAnalyticsInput[],
  target: number | null,
  maxLegalBalls = 120,
): RunRatePoint[] {
  return balls.map((ball) => {
    const crr =
      ball.legalBallsAfter > 0 ? roundRate((ball.totalRunsAfter * 6) / ball.legalBallsAfter) : null;

    let rrr: number | null = null;
    if (target !== null && ball.innings === 2) {
      const remainingRuns = target - ball.totalRunsAfter;
      const remainingLegal = maxLegalBalls - ball.legalBallsAfter;
      if (remainingRuns > 0 && remainingLegal > 0) {
        rrr = roundRate((remainingRuns * 6) / remainingLegal);
      }
    }

    return {
      seq: ball.seq,
      over: ball.overNo,
      legalBalls: ball.legalBallsAfter,
      overs: formatOversFromLegal(ball.legalBallsAfter),
      currentRunRate: crr,
      requiredRunRate: rrr,
    };
  });
}

export function computeScoringDistribution(balls: DeliveryAnalyticsInput[]): ScoringDistribution {
  const batterRuns = {
    dots: 0,
    ones: 0,
    twos: 0,
    threes: 0,
    fours: 0,
    sixes: 0,
    other: 0,
    totalBatRuns: 0,
  };
  const extras = {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    totalExtras: 0,
  };

  let totalLegalBalls = 0;

  for (const ball of balls) {
    if (ball.isLegal) totalLegalBalls += 1;

    batterRuns.totalBatRuns += ball.batRuns;
    if (ball.batRuns === 0 && ball.isLegal && ball.extras === 0) batterRuns.dots += 1;
    else if (ball.batRuns === 1) batterRuns.ones += 1;
    else if (ball.batRuns === 2) batterRuns.twos += 1;
    else if (ball.batRuns === 3) batterRuns.threes += 1;
    else if (ball.batRuns === 4) batterRuns.fours += 1;
    else if (ball.batRuns === 6) batterRuns.sixes += 1;
    else if (ball.batRuns > 0) batterRuns.other += 1;

    extras.totalExtras += ball.extras;
    if (ball.extraType === "wide") extras.wides += ball.extras;
    else if (ball.extraType === "no_ball" || ball.extraType === "noball")
      extras.noBalls += ball.extras;
    else if (ball.extraType === "bye") extras.byes += ball.extras;
    else if (ball.extraType === "leg_bye" || ball.extraType === "legbye")
      extras.legByes += ball.extras;
  }

  return {
    batterRuns,
    extras,
    totalInningsRuns: batterRuns.totalBatRuns + extras.totalExtras,
    totalLegalBalls,
    totalAttempts: balls.length,
  };
}

function resolveSectorFromDirection(angleDeg: number): string {
  const norm = ((angleDeg % 360) + 360) % 360;
  if (norm < 45) return "Third Man / Slip";
  if (norm < 90) return "Point / Cover";
  if (norm < 135) return "Extra Cover / Mid-off";
  if (norm < 180) return "Long-off / Straight";
  if (norm < 225) return "Long-on / Mid-wicket";
  if (norm < 270) return "Deep Mid-wicket / Square Leg";
  if (norm < 315) return "Fine Leg";
  return "Behind Square";
}

export function computeWagonWheel(balls: DeliveryAnalyticsInput[]): WagonWheelSummary {
  const shots: WagonWheelShot[] = [];
  const unrecordedSeqs: number[] = [];

  for (const ball of balls) {
    if (
      ball.shot &&
      typeof ball.shot.direction === "number" &&
      Number.isFinite(ball.shot.direction)
    ) {
      shots.push({
        seq: ball.seq,
        batterName: ball.strikerName,
        batRuns: ball.batRuns,
        angleDeg: ball.shot.direction,
        sector: resolveSectorFromDirection(ball.shot.direction),
        shotType: typeof ball.shot.type === "string" ? ball.shot.type : "stroke",
        distanceM: typeof ball.shot.distance === "number" ? ball.shot.distance : null,
      });
    } else if (ball.batRuns > 0 || ball.dismissalKind === "caught") {
      unrecordedSeqs.push(ball.seq);
    }
  }

  return {
    recordedCount: shots.length,
    unknownCount: unrecordedSeqs.length,
    shots,
    unrecordedSeqs,
  };
}

/**
 * Rolling 12-legal-ball momentum window.
 * Includes all delivery attempts (including wides/no-balls) occurring inside the span
 * anchored by the last 12 legal deliveries; marks partial when < 12 legal balls exist.
 */
export function computeRollingMomentum(balls: DeliveryAnalyticsInput[]): RollingMomentumPoint[] {
  const points: RollingMomentumPoint[] = [];
  const legalAttemptIndices: number[] = [];
  let prevRate: number | null = null;

  for (let i = 0; i < balls.length; i += 1) {
    const ball = balls[i];
    if (!ball) continue;
    if (ball.isLegal) {
      legalAttemptIndices.push(i);
    }

    const windowLegalCount = Math.min(12, legalAttemptIndices.length);
    const startIdx =
      legalAttemptIndices.length >= 12
        ? (legalAttemptIndices[legalAttemptIndices.length - 12] ?? 0)
        : 0;

    let runsInWindow = 0;
    let wicketsInWindow = 0;
    for (let j = startIdx; j <= i; j += 1) {
      const item = balls[j];
      if (!item) continue;
      runsInWindow += item.batRuns + item.extras;
      if (item.dismissalKind) wicketsInWindow += 1;
    }

    const rollingRunRate =
      windowLegalCount > 0 ? roundRate((runsInWindow * 6) / windowLegalCount) : null;
    const rateDeltaFromPrevious =
      rollingRunRate !== null && prevRate !== null ? roundRate(rollingRunRate - prevRate) : null;
    if (rollingRunRate !== null) {
      prevRate = rollingRunRate;
    }

    points.push({
      seq: ball.seq,
      overs: formatOversFromLegal(ball.legalBallsAfter),
      legalBallsInWindow: windowLegalCount,
      attemptsInWindow: i - startIdx + 1,
      runsInWindow,
      wicketsInWindow,
      rollingRunRate,
      rateDeltaFromPrevious,
      partial: windowLegalCount < 12,
    });
  }

  return points;
}

export function selectVerifiedTurningPoint(
  balls: DeliveryAnalyticsInput[],
  manhattan: ManhattanOver[],
  momentum: RollingMomentumPoint[],
): TurningPointEvidence | null {
  if (balls.length === 0) return null;
  const innings = balls[0]?.innings ?? 1;

  // 1. Largest verified rolling scoring-rate surge (at least 6 legal balls in window)
  let bestSurge: RollingMomentumPoint | null = null;
  for (const pt of momentum) {
    if (
      pt.legalBallsInWindow >= 6 &&
      pt.rateDeltaFromPrevious !== null &&
      pt.rateDeltaFromPrevious > 0 &&
      (!bestSurge || pt.rateDeltaFromPrevious > (bestSurge.rateDeltaFromPrevious ?? 0))
    ) {
      bestSurge = pt;
    }
  }

  // 2. Highest-scoring completed over
  let bestOver: ManhattanOver | null = null;
  for (const ov of manhattan) {
    if (ov.completed && (!bestOver || ov.runs > bestOver.runs)) {
      bestOver = ov;
    }
  }

  // 3. First or latest wicket breakthrough if no surge/big over
  const wicketBalls = balls.filter((b) => Boolean(b.dismissalKind));

  if (bestOver && bestOver.runs >= 12) {
    return {
      candidateType: "high_scoring_over",
      seq: bestOver.endSeq,
      over: bestOver.over,
      innings,
      title: `Over ${bestOver.over} Momentum Shift (${bestOver.runs} runs)`,
      explanation: `The highest-scoring completed over in this innings produced ${bestOver.runs} runs across ${bestOver.attempts} attempts.`,
      beforeValue: "Over start",
      afterValue: `${bestOver.runs} runs`,
    };
  }

  if (bestSurge && bestSurge.rateDeltaFromPrevious !== null) {
    const ball = balls.find((b) => b.seq === bestSurge?.seq);
    return {
      candidateType: "scoring_surge",
      seq: bestSurge.seq,
      over: ball?.overNo ?? 1,
      innings,
      title: `Scoring-Rate Surge (+${bestSurge.rateDeltaFromPrevious} RPO)`,
      explanation: `The largest recorded rolling scoring-rate increase occurred at delivery #${bestSurge.seq} (${bestSurge.overs} ov).`,
      beforeValue: `${roundRate((bestSurge.rollingRunRate ?? 0) - bestSurge.rateDeltaFromPrevious)} RPO`,
      afterValue: `${bestSurge.rollingRunRate ?? 0} RPO`,
    };
  }

  const latestWicket = wicketBalls[wicketBalls.length - 1];
  if (latestWicket) {
    return {
      candidateType: "wicket_breakthrough",
      seq: latestWicket.seq,
      over: latestWicket.overNo,
      innings,
      title: `Key Wicket (${latestWicket.dismissedName ?? latestWicket.strikerName})`,
      explanation: `Committed dismissal (${latestWicket.dismissalKind}) at delivery #${latestWicket.seq} (${formatOversFromLegal(latestWicket.legalBallsAfter)} ov).`,
      beforeValue: `${latestWicket.wicketsAfter - 1} wickets`,
      afterValue: `${latestWicket.wicketsAfter} wickets`,
    };
  }

  return null;
}

export function computeInningsAnalytics(
  balls: DeliveryAnalyticsInput[],
  target: number | null,
): InningsAnalyticsResult {
  const innings = balls[0]?.innings ?? 1;
  const lastBall = balls[balls.length - 1];
  const manhattan = computeManhattan(balls);
  const worm = computeWorm(balls);
  const runRate = computeRunRateSeries(balls, target);
  const scoringDistribution = computeScoringDistribution(balls);
  const wagonWheel = computeWagonWheel(balls);
  const momentum = computeRollingMomentum(balls);
  const turningPoint = selectVerifiedTurningPoint(balls, manhattan, momentum);

  return {
    innings,
    lastSeq: lastBall?.seq ?? 0,
    totalRuns: lastBall?.totalRunsAfter ?? 0,
    totalWickets: lastBall?.wicketsAfter ?? 0,
    totalLegalBalls: lastBall?.legalBallsAfter ?? 0,
    manhattan,
    worm,
    runRate,
    scoringDistribution,
    wagonWheel,
    momentum,
    turningPoint,
  };
}
