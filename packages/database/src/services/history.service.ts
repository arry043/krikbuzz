import {
  computeInningsAnalytics,
  type DeliveryAnalyticsInput,
  type InningsAnalyticsResult,
} from "@krikbuzz/cricket-engine";
import { getSharedPrismaClient } from "../client";
import { toSafeNumber } from "../utilities/bigint";

export interface MatchCycleSummaryItem {
  cycleId: number;
  uuid: string;
  teamA: string;
  teamB: string;
  startSeq: number;
  endSeq: number | null;
  result: unknown;
  createdAt: string;
}

export interface ReplayAttemptItem {
  seq: number;
  cycleId: number;
  innings: 1 | 2;
  over: number;
  deliveryInOver: number;
  isLegal: boolean;
  batRuns: number;
  extras: number;
  extraType: string | null;
  dismissal: string | null;
  striker: string;
  bowler: string;
  runs: number;
  wickets: number;
  overs: string;
  occurredAt: string;
}

export interface HistoricalBattingRow {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number | null;
  dismissalText: string | null;
}

export interface HistoricalBowlingRow {
  playerId: string;
  name: string;
  overs: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  economy: number | null;
}

export interface HistoricalPartnershipRow {
  batterA: string;
  batterB: string;
  runs: number;
  balls: number;
  startSeq: number;
  endSeq: number;
  active: boolean;
}

export interface HistoricalFallOfWicketRow {
  wicketNo: number;
  scoreAtDismissal: number;
  batter: string;
  overs: string;
  seq: number;
  dismissalKind: string;
}

export interface HistoricalSnapshotResult {
  matchId: string;
  title: string;
  cycleId: number;
  innings: 1 | 2;
  seq: number;
  over: number;
  deliveryInOver: number;
  battingTeam: string;
  bowlingTeam: string;
  striker: string;
  nonStriker: string;
  bowler: string;
  target: number | null;
  score: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    runRate: number | null;
  };
  batting: HistoricalBattingRow[];
  bowling: HistoricalBowlingRow[];
  partnerships: HistoricalPartnershipRow[];
  fallOfWickets: HistoricalFallOfWicketRow[];
  recentCommentary: Array<{
    ballSeq: number;
    overs: string;
    line: string;
    status: string;
  }>;
  occurredAt: string;
}

export interface MatchInsightsResponse {
  matchId: string;
  cycleId: number;
  innings: 1 | 2;
  lastSeq: number;
  target: number | null;
  analytics: InningsAnalyticsResult;
  partnerships: HistoricalPartnershipRow[];
  fallOfWickets: HistoricalFallOfWicketRow[];
}

function roundRate(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export async function listMatchCycles(
  matchId: string,
  limit = 25,
): Promise<MatchCycleSummaryItem[]> {
  const prisma = getSharedPrismaClient();
  const rows = await prisma.matchCycle.findMany({
    where: { match_id: matchId },
    orderBy: { cycle_no: "desc" },
    take: Math.min(50, Math.max(1, limit)),
    include: {
      ref_team_a: { select: { name: true } },
      ref_team_b: { select: { name: true } },
    },
  });

  return rows.map((row) => ({
    cycleId: row.cycle_no,
    uuid: row.id,
    teamA: row.ref_team_a.name,
    teamB: row.ref_team_b.name,
    startSeq: toSafeNumber(row.start_seq, "cycle.start_seq"),
    endSeq: row.end_seq !== null ? toSafeNumber(row.end_seq, "cycle.end_seq") : null,
    result: row.result,
    createdAt: row.created_at.toISOString(),
  }));
}

async function resolveTargetCycle(matchId: string, cycleNo?: number) {
  const prisma = getSharedPrismaClient();
  if (typeof cycleNo === "number" && Number.isInteger(cycleNo) && cycleNo >= 1) {
    return prisma.matchCycle.findUnique({
      where: { match_id_cycle_no: { match_id: matchId, cycle_no: cycleNo } },
      include: {
        ref_team_a: { select: { name: true } },
        ref_team_b: { select: { name: true } },
      },
    });
  }

  const state = await prisma.matchState.findUnique({
    where: { match_id: matchId },
    select: { cycle_id: true },
  });
  if (!state) return null;

  return prisma.matchCycle.findUnique({
    where: { id: state.cycle_id },
    include: {
      ref_team_a: { select: { name: true } },
      ref_team_b: { select: { name: true } },
    },
  });
}

export async function listReplayAttempts(
  matchId: string,
  opts: { cycleId?: number; innings?: 1 | 2; limit?: number } = {},
): Promise<{
  matchId: string;
  cycleId: number;
  attempts: ReplayAttemptItem[];
} | null> {
  const prisma = getSharedPrismaClient();
  const cycle = await resolveTargetCycle(matchId, opts.cycleId);
  if (!cycle) return null;

  const balls = await prisma.ball.findMany({
    where: {
      cycle_id: cycle.id,
      ...(opts.innings ? { innings: opts.innings } : {}),
    },
    orderBy: { seq: "asc" },
    take: Math.min(300, Math.max(1, opts.limit ?? 300)),
    include: {
      ref_striker: { select: { name: true } },
      ref_bowler: { select: { name: true } },
    },
  });

  const attempts: ReplayAttemptItem[] = balls.map((b) => {
    const score = b.score as { runs?: number; wickets?: number; overs?: string };
    return {
      seq: toSafeNumber(b.seq, "ball.seq"),
      cycleId: cycle.cycle_no,
      innings: (b.innings === 2 ? 2 : 1) as 1 | 2,
      over: b.over_no,
      deliveryInOver: b.delivery_in_over,
      isLegal: b.is_legal,
      batRuns: b.bat_runs,
      extras: b.extras,
      extraType: b.extra_type,
      dismissal: b.dismissal,
      striker: b.ref_striker.name,
      bowler: b.ref_bowler.name,
      runs: typeof score.runs === "number" ? score.runs : 0,
      wickets: typeof score.wickets === "number" ? score.wickets : 0,
      overs: typeof score.overs === "string" ? score.overs : "0.0",
      occurredAt: b.occurred_at.toISOString(),
    };
  });

  return {
    matchId,
    cycleId: cycle.cycle_no,
    attempts,
  };
}

function buildLedgerFromBalls(
  balls: Array<{
    seq: bigint;
    over_no: number;
    bat_runs: number;
    extras: number;
    extra_type: string | null;
    is_legal: boolean;
    striker: string;
    non_striker: string;
    bowler: string;
    dismissed_id: string | null;
    dismissal: string | null;
    score: unknown;
    ref_striker: { name: string };
    ref_non_striker: { name: string };
    ref_bowler: { name: string };
    ref_dismissed_id: { name: string } | null;
  }>,
) {
  const battingMap = new Map<string, HistoricalBattingRow>();
  const bowlingMap = new Map<string, HistoricalBowlingRow>();
  const partnerships: HistoricalPartnershipRow[] = [];
  const fallOfWickets: HistoricalFallOfWicketRow[] = [];

  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (!b) continue;
    const seq = toSafeNumber(b.seq, "ball.seq");
    const score = b.score as { runs?: number; wickets?: number; overs?: string };
    const totalRuns = typeof score.runs === "number" ? score.runs : 0;
    const totalWickets = typeof score.wickets === "number" ? score.wickets : 0;
    const oversText = typeof score.overs === "string" ? score.overs : "0.0";

    // Batting
    const strikerRow = battingMap.get(b.striker) ?? {
      playerId: b.striker,
      name: b.ref_striker.name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: null,
      dismissalText: null,
    };
    strikerRow.runs += b.bat_runs;
    if (b.is_legal || b.extra_type === "noball") {
      strikerRow.balls += 1;
    }
    if (b.bat_runs === 4) strikerRow.fours += 1;
    if (b.bat_runs === 6) strikerRow.sixes += 1;
    strikerRow.strikeRate =
      strikerRow.balls > 0 ? roundRate((strikerRow.runs * 100) / strikerRow.balls) : null;
    battingMap.set(b.striker, strikerRow);

    if (!battingMap.has(b.non_striker)) {
      battingMap.set(b.non_striker, {
        playerId: b.non_striker,
        name: b.ref_non_striker.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: null,
        dismissalText: null,
      });
    }

    // Bowling
    const bowlerRow = bowlingMap.get(b.bowler) ?? {
      playerId: b.bowler,
      name: b.ref_bowler.name,
      overs: "0.0",
      legalBalls: 0,
      runs: 0,
      wickets: 0,
      economy: null,
    };
    if (b.is_legal) bowlerRow.legalBalls += 1;
    if (b.extra_type !== "bye" && b.extra_type !== "legbye") {
      bowlerRow.runs += b.bat_runs + b.extras;
    }
    bowlerRow.overs = formatOvers(bowlerRow.legalBalls);
    bowlerRow.economy =
      bowlerRow.legalBalls > 0 ? roundRate((bowlerRow.runs * 6) / bowlerRow.legalBalls) : null;

    // Dismissal
    if (b.dismissal && b.dismissed_id) {
      let dismissalKind = "wicket";
      try {
        const parsed = JSON.parse(b.dismissal) as { kind?: string; creditedBowler?: boolean };
        dismissalKind = parsed.kind ?? "wicket";
        if (parsed.creditedBowler !== false && dismissalKind !== "runout") {
          bowlerRow.wickets += 1;
        }
      } catch {
        bowlerRow.wickets += 1;
      }

      const dismissedRow = battingMap.get(b.dismissed_id);
      if (dismissedRow) {
        dismissedRow.dismissalText = `${dismissalKind} b ${b.ref_bowler.name}`;
      }

      fallOfWickets.push({
        wicketNo: totalWickets,
        scoreAtDismissal: totalRuns,
        batter: b.ref_dismissed_id?.name ?? b.ref_striker.name,
        overs: oversText,
        seq,
        dismissalKind,
      });
    }
    bowlingMap.set(b.bowler, bowlerRow);

    // Partnership grouping by sorted pair
    const pairNames = [b.ref_striker.name, b.ref_non_striker.name].sort();
    const lastPartnership = partnerships[partnerships.length - 1];
    if (
      lastPartnership &&
      lastPartnership.batterA === pairNames[0] &&
      lastPartnership.batterB === pairNames[1] &&
      lastPartnership.active
    ) {
      lastPartnership.runs += b.bat_runs + b.extras;
      if (b.is_legal) lastPartnership.balls += 1;
      lastPartnership.endSeq = seq;
      if (b.dismissal) {
        lastPartnership.active = false;
      }
    } else {
      if (lastPartnership) lastPartnership.active = false;
      partnerships.push({
        batterA: pairNames[0] ?? b.ref_striker.name,
        batterB: pairNames[1] ?? b.ref_non_striker.name,
        runs: b.bat_runs + b.extras,
        balls: b.is_legal ? 1 : 0,
        startSeq: seq,
        endSeq: seq,
        active: !b.dismissal,
      });
    }
  }

  return {
    batting: [...battingMap.values()],
    bowling: [...bowlingMap.values()],
    partnerships,
    fallOfWickets,
  };
}

export async function getHistoricalSnapshotAtSeq(
  matchId: string,
  cycleNo: number,
  targetSeq: number,
): Promise<HistoricalSnapshotResult | null> {
  const prisma = getSharedPrismaClient();
  const cycle = await resolveTargetCycle(matchId, cycleNo);
  if (!cycle) return null;

  const targetBall = await prisma.ball.findFirst({
    where: {
      match_id: matchId,
      cycle_id: cycle.id,
      seq: BigInt(targetSeq),
    },
    include: {
      ref_match_id: { select: { title: true } },
    },
  });
  if (!targetBall) return null;

  const balls = await prisma.ball.findMany({
    where: {
      cycle_id: cycle.id,
      innings: targetBall.innings,
      seq: { lte: BigInt(targetSeq) },
    },
    orderBy: { seq: "asc" },
    include: {
      ref_striker: { select: { name: true } },
      ref_non_striker: { select: { name: true } },
      ref_bowler: { select: { name: true } },
      ref_dismissed_id: { select: { name: true } },
      via_Commentary_ball_id: { select: { line: true, status: true } },
    },
  });

  const ledger = buildLedgerFromBalls(balls);
  const inningsRow = await prisma.innings.findUnique({
    where: { cycle_id_innings_no: { cycle_id: cycle.id, innings_no: targetBall.innings } },
    include: {
      ref_batting_team: { select: { name: true } },
      ref_bowling_team: { select: { name: true } },
    },
  });

  let target: number | null = null;
  if (targetBall.innings === 2) {
    const firstInnings = await prisma.innings.findUnique({
      where: { cycle_id_innings_no: { cycle_id: cycle.id, innings_no: 1 } },
      select: { runs: true },
    });
    if (firstInnings) target = firstInnings.runs + 1;
  }

  const last = balls[balls.length - 1];
  const score = (last?.score ?? { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0" }) as {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
  };

  const recentCommentary = [...balls]
    .reverse()
    .slice(0, 20)
    .map((b) => {
      const s = b.score as { overs?: string };
      return {
        ballSeq: toSafeNumber(b.seq, "ball.seq"),
        overs: typeof s.overs === "string" ? s.overs : "0.0",
        line:
          b.via_Commentary_ball_id?.line ??
          `${b.ref_bowler.name} to ${b.ref_striker.name}, ${b.bat_runs + b.extras} runs.`,
        status: b.via_Commentary_ball_id?.status ?? "fallback",
      };
    });

  return {
    matchId,
    title: targetBall.ref_match_id.title,
    cycleId: cycle.cycle_no,
    innings: (targetBall.innings === 2 ? 2 : 1) as 1 | 2,
    seq: targetSeq,
    over: targetBall.over_no,
    deliveryInOver: targetBall.delivery_in_over,
    battingTeam: inningsRow?.ref_batting_team.name ?? cycle.ref_team_a.name,
    bowlingTeam: inningsRow?.ref_bowling_team.name ?? cycle.ref_team_b.name,
    striker: last?.ref_striker.name ?? "Batter",
    nonStriker: last?.ref_non_striker.name ?? "Non-striker",
    bowler: last?.ref_bowler.name ?? "Bowler",
    target,
    score: {
      runs: score.runs ?? 0,
      wickets: score.wickets ?? 0,
      legalBalls: score.legalBalls ?? 0,
      overs: score.overs ?? "0.0",
      runRate:
        (score.legalBalls ?? 0) > 0
          ? roundRate(((score.runs ?? 0) * 6) / (score.legalBalls ?? 1))
          : null,
    },
    batting: ledger.batting,
    bowling: ledger.bowling,
    partnerships: ledger.partnerships,
    fallOfWickets: ledger.fallOfWickets,
    recentCommentary,
    occurredAt: targetBall.occurred_at.toISOString(),
  };
}

export async function getMatchInsights(
  matchId: string,
  opts: { cycleId?: number; innings?: 1 | 2; asOfSeq?: number } = {},
): Promise<MatchInsightsResponse | null> {
  const prisma = getSharedPrismaClient();
  const cycle = await resolveTargetCycle(matchId, opts.cycleId);
  if (!cycle) return null;

  let inningsNo: 1 | 2 = opts.innings ?? 1;
  if (!opts.innings) {
    const latestBall = await prisma.ball.findFirst({
      where: {
        cycle_id: cycle.id,
        ...(opts.asOfSeq ? { seq: { lte: BigInt(opts.asOfSeq) } } : {}),
      },
      orderBy: { seq: "desc" },
      select: { innings: true },
    });
    if (latestBall) inningsNo = latestBall.innings === 2 ? 2 : 1;
  }

  const balls = await prisma.ball.findMany({
    where: {
      cycle_id: cycle.id,
      innings: inningsNo,
      ...(opts.asOfSeq ? { seq: { lte: BigInt(opts.asOfSeq) } } : {}),
    },
    orderBy: { seq: "asc" },
    include: {
      ref_striker: { select: { name: true } },
      ref_non_striker: { select: { name: true } },
      ref_bowler: { select: { name: true } },
      ref_dismissed_id: { select: { name: true } },
    },
  });

  let target: number | null = null;
  if (inningsNo === 2) {
    const firstInnings = await prisma.innings.findUnique({
      where: { cycle_id_innings_no: { cycle_id: cycle.id, innings_no: 1 } },
      select: { runs: true },
    });
    if (firstInnings) target = firstInnings.runs + 1;
  }

  const analyticsInputs: DeliveryAnalyticsInput[] = balls.map((b) => {
    const score = b.score as { runs?: number; wickets?: number; legalBalls?: number };
    let dismissalKind: string | null = null;
    if (b.dismissal) {
      try {
        const parsed = JSON.parse(b.dismissal) as { kind?: string };
        dismissalKind = parsed.kind ?? "wicket";
      } catch {
        dismissalKind = "wicket";
      }
    }
    return {
      seq: toSafeNumber(b.seq, "ball.seq"),
      cycleId: cycle.cycle_no,
      innings: inningsNo,
      overNo: b.over_no,
      deliveryInOver: b.delivery_in_over,
      strikerId: b.striker,
      strikerName: b.ref_striker.name,
      bowlerId: b.bowler,
      bowlerName: b.ref_bowler.name,
      batRuns: b.bat_runs,
      extras: b.extras,
      extraType: b.extra_type,
      isLegal: b.is_legal,
      dismissalKind,
      dismissedName: b.ref_dismissed_id?.name ?? null,
      shot: (b.shot ?? null) as DeliveryAnalyticsInput["shot"],
      totalRunsAfter: typeof score.runs === "number" ? score.runs : 0,
      wicketsAfter: typeof score.wickets === "number" ? score.wickets : 0,
      legalBallsAfter: typeof score.legalBalls === "number" ? score.legalBalls : 0,
    };
  });

  const analytics = computeInningsAnalytics(analyticsInputs, target);
  const ledger = buildLedgerFromBalls(balls);

  return {
    matchId,
    cycleId: cycle.cycle_no,
    innings: inningsNo,
    lastSeq: analytics.lastSeq,
    target,
    analytics,
    partnerships: ledger.partnerships,
    fallOfWickets: ledger.fallOfWickets,
  };
}
