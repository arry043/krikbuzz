import type { InningsHighlight, InningsSummaryResponse } from "@krikbuzz/contracts";
import { formatOvers } from "@krikbuzz/cricket-engine";
import type { Prisma } from "@prisma/client";
import type { PrismaClient } from "../client";
import { enqueueOutboxEvent } from "../transactions";
import { toSafeNumber } from "../utilities/bigint";

export interface DbCommentaryFactPacket {
  matchId: string;
  cycleId: string;
  cycleNo: number;
  innings: 1 | 2;
  ballSeq: number;
  ballId: string;
  over: number;
  ball: number;
  battingTeamName: string;
  bowlingTeamName: string;
  strikerName: string;
  nonStrikerName: string;
  bowlerName: string;
  batRuns: number;
  extras: number;
  totalRuns: number;
  extraType: "wide" | "no_ball" | "bye" | "leg_bye" | null;
  isLegal: boolean;
  isWicket: boolean;
  dismissalKind: string | null;
  dismissedBatterName: string | null;
  scoreBefore: { runs: number; wickets: number; overs: string };
  scoreAfter: { runs: number; wickets: number; overs: string };
  target: number | null;
}

export interface DbHighlightCandidate {
  candidateId: string;
  category:
    | "TOP_BATTER"
    | "BEST_BOWLER"
    | "HIGHEST_PARTNERSHIP"
    | "HIGHEST_SCORING_OVER"
    | "BOUNDARY_TOTAL"
    | "EXTRAS"
    | "CHASE_COMPLETION"
    | "INNINGS_TOTAL";
  factText: string;
  ballSeqs: number[];
}

export interface DbInningsEvidencePacket {
  matchId: string;
  cycleId: string;
  cycleNo: number;
  innings: 1 | 2;
  inningsId: string;
  battingTeamName: string;
  bowlingTeamName: string;
  totalRuns: number;
  totalWickets: number;
  oversDisplay: string;
  legalBalls: number;
  target: number | null;
  chaseOutcome: "won" | "lost" | "tied" | "not_applicable";
  extrasTotal: number;
  fours: number;
  sixes: number;
  topBatter: { name: string; runs: number; balls: number } | null;
  bestBowler: { name: string; wickets: number; runsConceded: number; overs: string } | null;
  highestPartnership: { batters: string; runs: number; balls: number } | null;
  candidates: DbHighlightCandidate[];
}

export async function buildCommentaryFactPacket(
  prisma: PrismaClient,
  matchId: string,
  ballSeq: number,
): Promise<DbCommentaryFactPacket | null> {
  const ball = await prisma.ball.findUnique({
    where: { match_id_seq: { match_id: matchId, seq: BigInt(ballSeq) } },
  });
  if (!ball) return null;

  const cycle = await prisma.matchCycle.findUnique({
    where: { id: ball.cycle_id },
    select: { id: true, cycle_no: true, team_a: true, team_b: true },
  });
  if (!cycle) return null;

  const inningsRow = await prisma.innings.findUnique({
    where: { cycle_id_innings_no: { cycle_id: ball.cycle_id, innings_no: ball.innings } },
    select: { batting_team: true, bowling_team: true, target: true },
  });

  const [teams, players] = await Promise.all([
    prisma.team.findMany({
      where: {
        id: {
          in: [inningsRow?.batting_team ?? cycle.team_a, inningsRow?.bowling_team ?? cycle.team_b],
        },
      },
      select: { id: true, name: true },
    }),
    prisma.player.findMany({
      where: {
        id: {
          in: [
            ball.striker,
            ball.non_striker,
            ball.bowler,
            ...(ball.dismissed_id ? [ball.dismissed_id] : []),
          ],
        },
      },
      select: { id: true, name: true },
    }),
  ]);

  const teamMap = new Map(teams.map((t) => [t.id, t.name]));
  const playerMap = new Map(players.map((p) => [p.id, p.name]));

  const scoreAfter = ball.score as {
    runs: number;
    wickets: number;
    overs: string;
    legalBalls?: number;
  };
  const totalRuns = ball.bat_runs + ball.extras;
  const isWicket = Boolean(ball.dismissed_id);
  const legalAfter = scoreAfter.legalBalls ?? 0;
  const legalBefore = Math.max(0, legalAfter - (ball.is_legal ? 1 : 0));

  let dismissalKind: string | null = null;
  if (typeof ball.dismissal === "string") {
    try {
      const parsed = JSON.parse(ball.dismissal) as { kind?: string };
      dismissalKind = parsed.kind ?? null;
    } catch {
      dismissalKind = null;
    }
  } else if (ball.dismissal && typeof ball.dismissal === "object") {
    dismissalKind = (ball.dismissal as { kind?: string }).kind ?? null;
  }

  return {
    matchId: ball.match_id,
    cycleId: ball.cycle_id,
    cycleNo: cycle.cycle_no,
    innings: ball.innings as 1 | 2,
    ballSeq: toSafeNumber(ball.seq, "seq"),
    ballId: ball.id,
    over: ball.over_no,
    ball: ball.delivery_in_over,
    battingTeamName: teamMap.get(inningsRow?.batting_team ?? cycle.team_a) ?? "Batting Team",
    bowlingTeamName: teamMap.get(inningsRow?.bowling_team ?? cycle.team_b) ?? "Bowling Team",
    strikerName: playerMap.get(ball.striker) ?? "Striker",
    nonStrikerName: playerMap.get(ball.non_striker) ?? "Non-striker",
    bowlerName: playerMap.get(ball.bowler) ?? "Bowler",
    batRuns: ball.bat_runs,
    extras: ball.extras,
    totalRuns,
    extraType: (ball.extra_type as DbCommentaryFactPacket["extraType"]) ?? null,
    isLegal: ball.is_legal,
    isWicket,
    dismissalKind,
    dismissedBatterName: ball.dismissed_id ? (playerMap.get(ball.dismissed_id) ?? "Batter") : null,
    scoreBefore: {
      runs: Math.max(0, scoreAfter.runs - totalRuns),
      wickets: Math.max(0, scoreAfter.wickets - (isWicket ? 1 : 0)),
      overs: formatOvers(legalBefore),
    },
    scoreAfter: {
      runs: scoreAfter.runs,
      wickets: scoreAfter.wickets,
      overs: scoreAfter.overs,
    },
    target: inningsRow?.target ?? null,
  };
}

export async function persistCommentaryResult(
  prisma: PrismaClient,
  params: {
    ballId: string;
    matchId: string;
    cycleUuid: string;
    cycleNo: number;
    ballSeq: number;
    line: string;
    status: "ready" | "fallback";
    model: string;
    validator: string;
    evidence: Record<string, unknown>;
    attempts: number;
    emitRealtime: boolean;
  },
): Promise<{ updated: boolean }> {
  return prisma.$transaction(async (tx) => {
    // Lock only during persistence. Generation has already finished outside this transaction.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"commentary:" + params.ballId},0))`;
    const existing = await tx.commentary.findUnique({
      where: { ball_id: params.ballId },
      select: { id: true, status: true },
    });

    // Conditional persistence: never overwrite an already-accepted "ready" canonical line
    if (
      existing &&
      (existing.status === "ready" ||
        (existing.status === "fallback" && params.status === "fallback"))
    ) {
      return { updated: false };
    }

    const dbStatus = params.status === "ready" ? "ready" : "fallback";

    if (existing) {
      await tx.commentary.update({
        where: { id: existing.id },
        data: {
          status: dbStatus,
          line: params.line,
          model: params.model,
          validator: params.validator,
          evidence: params.evidence as Prisma.InputJsonValue,
          attempts: params.attempts,
        },
      });
    } else {
      await tx.commentary.create({
        data: {
          ball_id: params.ballId,
          status: dbStatus,
          line: params.line,
          model: params.model,
          validator: params.validator,
          evidence: params.evidence as Prisma.InputJsonValue,
          attempts: params.attempts,
        },
      });
    }

    if (params.emitRealtime) {
      await enqueueOutboxEvent(tx, {
        eventKey: `commentary:${params.matchId}:${params.ballSeq}`,
        destination: "realtime",
        matchId: params.matchId,
        cycleId: params.cycleUuid,
        sourceSeq: BigInt(params.ballSeq),
        kind: "commentary",
        payload: {
          type: "commentary",
          matchId: params.matchId,
          cycleId: params.cycleNo,
          ballSeq: params.ballSeq,
          line: params.line,
          status: "ready",
        },
      });
    }

    return { updated: true };
  });
}

export async function buildInningsEvidenceFromDb(
  prisma: PrismaClient,
  inningsId: string,
): Promise<DbInningsEvidencePacket | null> {
  const inningsRow = await prisma.innings.findUnique({
    where: { id: inningsId },
    include: {
      ref_cycle_id: { select: { id: true, match_id: true, cycle_no: true } },
    },
  });
  if (!inningsRow) return null;

  const [teams, battingStats, bowlingStats, partnerships, overs, balls, players] =
    await Promise.all([
      prisma.team.findMany({
        where: { id: { in: [inningsRow.batting_team, inningsRow.bowling_team] } },
        select: { id: true, name: true },
      }),
      prisma.battingStat.findMany({
        where: { innings_id: inningsId },
        orderBy: [{ runs: "desc" }, { balls: "asc" }],
      }),
      prisma.bowlingStat.findMany({
        where: { innings_id: inningsId },
        orderBy: [{ wickets: "desc" }, { conceded: "asc" }],
      }),
      prisma.partnership.findMany({
        where: { innings_id: inningsId },
        orderBy: [{ runs: "desc" }, { balls: "asc" }],
      }),
      prisma.over.findMany({
        where: { cycle_id: inningsRow.cycle_id, innings: inningsRow.innings_no },
        orderBy: [{ runs: "desc" }, { over_no: "asc" }],
      }),
      prisma.ball.findMany({
        where: { cycle_id: inningsRow.cycle_id, innings: inningsRow.innings_no },
        orderBy: { seq: "asc" },
        select: {
          seq: true,
          over_no: true,
          striker: true,
          non_striker: true,
          bowler: true,
          bat_runs: true,
          extras: true,
          dismissed_id: true,
        },
      }),
      prisma.player.findMany({ select: { id: true, name: true } }),
    ]);

  const teamMap = new Map(teams.map((t) => [t.id, t.name]));
  const playerMap = new Map(players.map((p) => [p.id, p.name]));
  const battingTeamName = teamMap.get(inningsRow.batting_team) ?? "Batting Team";
  const bowlingTeamName = teamMap.get(inningsRow.bowling_team) ?? "Bowling Team";

  const firstSeq = balls[0] ? toSafeNumber(balls[0].seq, "seq") : 1;
  const lastSeq = balls[balls.length - 1]
    ? toSafeNumber(balls[balls.length - 1]!.seq, "seq")
    : firstSeq;
  const fallbackSeqs = [lastSeq];

  const fours = balls.filter((b) => b.bat_runs === 4).length;
  const sixes = balls.filter((b) => b.bat_runs === 6).length;
  const extrasTotal = balls.reduce((acc, b) => acc + b.extras, 0);

  let chaseOutcome: DbInningsEvidencePacket["chaseOutcome"] = "not_applicable";
  if (inningsRow.innings_no === 2 && inningsRow.target !== null) {
    if (inningsRow.runs >= inningsRow.target) chaseOutcome = "won";
    else if (inningsRow.runs === inningsRow.target - 1) chaseOutcome = "tied";
    else chaseOutcome = "lost";
  }

  const candidates: DbHighlightCandidate[] = [];

  const topBat = battingStats[0] ?? null;
  const topBatter = topBat
    ? {
        name: playerMap.get(topBat.player_id) ?? "Batter",
        runs: topBat.runs,
        balls: topBat.balls,
      }
    : null;
  if (topBat && topBatter) {
    const seqs = balls
      .filter((b) => b.striker === topBat.player_id && b.bat_runs > 0)
      .slice(-3)
      .map((b) => toSafeNumber(b.seq, "seq"));
    candidates.push({
      candidateId: "top-batter",
      category: "TOP_BATTER",
      factText: `${topBatter.name} top-scored with ${topBatter.runs} runs off ${topBatter.balls} balls.`,
      ballSeqs: seqs.length > 0 ? seqs : fallbackSeqs,
    });
  }

  const bestBowl = bowlingStats[0] ?? null;
  const bestBowler = bestBowl
    ? {
        name: playerMap.get(bestBowl.player_id) ?? "Bowler",
        wickets: bestBowl.wickets,
        runsConceded: bestBowl.conceded,
        overs: formatOvers(bestBowl.legal_balls),
      }
    : null;
  if (bestBowl && bestBowler) {
    const seqs = balls
      .filter((b) => b.bowler === bestBowl.player_id)
      .slice(-3)
      .map((b) => toSafeNumber(b.seq, "seq"));
    candidates.push({
      candidateId: "best-bowler",
      category: "BEST_BOWLER",
      factText: `${bestBowler.name} led the attack with ${bestBowler.wickets}/${bestBowler.runsConceded} in ${bestBowler.overs} overs.`,
      ballSeqs: seqs.length > 0 ? seqs : fallbackSeqs,
    });
  }

  const topPart = partnerships[0] ?? null;
  const highestPartnership = topPart
    ? {
        batters: `${playerMap.get(topPart.first_player) ?? "Batter 1"} & ${playerMap.get(topPart.second_player) ?? "Batter 2"}`,
        runs: topPart.runs,
        balls: topPart.balls,
      }
    : null;
  if (topPart && highestPartnership) {
    candidates.push({
      candidateId: "highest-partnership",
      category: "HIGHEST_PARTNERSHIP",
      factText: `${highestPartnership.batters} added ${highestPartnership.runs} runs from ${highestPartnership.balls} balls.`,
      ballSeqs: fallbackSeqs,
    });
  }

  const topOver = overs[0] ?? null;
  if (topOver) {
    const overSeqs = balls
      .filter((b) => b.over_no === topOver.over_no)
      .map((b) => toSafeNumber(b.seq, "seq"));
    candidates.push({
      candidateId: "highest-over",
      category: "HIGHEST_SCORING_OVER",
      factText: `Over ${topOver.over_no} produced ${topOver.runs} runs, the highest-scoring over of the innings.`,
      ballSeqs: overSeqs.length > 0 ? overSeqs : fallbackSeqs,
    });
  }

  candidates.push({
    candidateId: "boundary-total",
    category: "BOUNDARY_TOTAL",
    factText: `${battingTeamName} struck ${fours} fours and ${sixes} sixes across ${formatOvers(inningsRow.legal_balls)} overs.`,
    ballSeqs: balls
      .filter((b) => b.bat_runs === 4 || b.bat_runs === 6)
      .slice(0, 3)
      .map((b) => toSafeNumber(b.seq, "seq"))
      .concat(fallbackSeqs)
      .slice(0, 3),
  });

  candidates.push({
    candidateId: "innings-total",
    category: "INNINGS_TOTAL",
    factText: `${battingTeamName} finished on ${inningsRow.runs}/${inningsRow.wickets} (${extrasTotal} extras).`,
    ballSeqs: fallbackSeqs,
  });

  return {
    matchId: inningsRow.ref_cycle_id.match_id,
    cycleId: inningsRow.cycle_id,
    cycleNo: inningsRow.ref_cycle_id.cycle_no,
    innings: inningsRow.innings_no as 1 | 2,
    inningsId: inningsRow.id,
    battingTeamName,
    bowlingTeamName,
    totalRuns: inningsRow.runs,
    totalWickets: inningsRow.wickets,
    oversDisplay: formatOvers(inningsRow.legal_balls),
    legalBalls: inningsRow.legal_balls,
    target: inningsRow.target ?? null,
    chaseOutcome,
    extrasTotal,
    fours,
    sixes,
    topBatter,
    bestBowler,
    highestPartnership,
    candidates,
  };
}

export async function persistInningsSummaryResult(
  prisma: PrismaClient,
  params: {
    inningsId: string;
    matchId: string;
    cycleUuid: string;
    cycleNo: number;
    innings: 1 | 2;
    finalSeq: number;
    paragraph: string;
    highlights: InningsHighlight[];
    evidence: Record<string, unknown>;
    status: "ready" | "fallback";
    model: string;
    validator: string;
    attempts: number;
  },
): Promise<{ updated: boolean }> {
  return prisma.$transaction(async (tx) => {
    // Lock only during persistence. Generation has already finished outside this transaction.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"inningsSummary:" + params.inningsId},0))`;
    const existing = await tx.inningsSummary.findUnique({
      where: { innings_id: params.inningsId },
      select: { id: true, status: true },
    });
    if (
      existing &&
      (existing.status === "ready" ||
        (existing.status === "fallback" && params.status === "fallback"))
    ) {
      return { updated: false };
    }

    const dbStatus = params.status === "ready" ? "ready" : "fallback";
    if (existing) {
      await tx.inningsSummary.update({
        where: { id: existing.id },
        data: {
          status: dbStatus,
          paragraph: params.paragraph,
          highlights: params.highlights as unknown as Prisma.InputJsonValue,
          evidence: params.evidence as Prisma.InputJsonValue,
          model: params.model,
          validator: params.validator,
          attempts: params.attempts,
        },
      });
    } else {
      await tx.inningsSummary.create({
        data: {
          innings_id: params.inningsId,
          status: dbStatus,
          paragraph: params.paragraph,
          highlights: params.highlights as unknown as Prisma.InputJsonValue,
          evidence: params.evidence as Prisma.InputJsonValue,
          model: params.model,
          validator: params.validator,
          attempts: params.attempts,
        },
      });
    }

    await enqueueOutboxEvent(tx, {
      eventKey: `innings_summary:${params.cycleUuid}:${params.innings}${existing?.status === "fallback" ? ":upgrade" : ""}`,
      destination: "realtime",
      matchId: params.matchId,
      cycleId: params.cycleUuid,
      sourceSeq: BigInt(params.finalSeq),
      kind: "innings_summary",
      payload: {
        type: "innings_summary",
        matchId: params.matchId,
        cycleId: params.cycleNo,
        innings: params.innings,
        paragraph: params.paragraph,
        highlights: params.highlights as unknown as Prisma.InputJsonValue,
      },
    });

    return { updated: true };
  });
}

export async function getInningsSummary(
  prisma: PrismaClient,
  params: { matchId: string; cycleId?: number; innings: 1 | 2 },
): Promise<InningsSummaryResponse | null> {
  const state = await prisma.matchState.findUnique({
    where: { match_id: params.matchId },
    select: { cycle_id: true },
  });
  if (!state) return null;

  const cycle = params.cycleId
    ? await prisma.matchCycle.findUnique({
        where: { match_id_cycle_no: { match_id: params.matchId, cycle_no: params.cycleId } },
        select: { id: true, cycle_no: true },
      })
    : await prisma.matchCycle.findUnique({
        where: { id: state.cycle_id },
        select: { id: true, cycle_no: true },
      });
  if (!cycle) return null;

  const inningsRow = await prisma.innings.findUnique({
    where: { cycle_id_innings_no: { cycle_id: cycle.id, innings_no: params.innings } },
    include: { via_InningsSummary_innings_id: true },
  });
  if (!inningsRow) return null;

  const sum = inningsRow.via_InningsSummary_innings_id ?? null;
  if (
    !sum ||
    !sum.paragraph ||
    !Array.isArray(sum.highlights) ||
    (sum.highlights as unknown[]).length !== 3
  ) {
    return {
      cycleId: cycle.cycle_no,
      innings: params.innings,
      status: "pending",
      paragraph: null,
      highlights: [],
    };
  }

  return {
    cycleId: cycle.cycle_no,
    innings: params.innings,
    status: "ready",
    paragraph: sum.paragraph,
    highlights: sum.highlights as unknown as InningsHighlight[],
  };
}

export async function reconcileMissingAiWork(
  prisma: PrismaClient,
  params: { matchId?: string; limit?: number } = {},
): Promise<{ commentaryRequeued: number; summariesRequeued: number }> {
  const limit = Math.min(params.limit ?? 50, 200);
  let commentaryRequeued = 0;
  let summariesRequeued = 0;

  const pendingCommentaries = await prisma.commentary.findMany({
    where: {
      status: "pending",
      ...(params.matchId ? { ref_ball_id: { match_id: params.matchId } } : {}),
    },
    orderBy: { created_at: "desc" },
    take: limit,
  });

  for (const c of pendingCommentaries) {
    const b = await prisma.ball.findUnique({
      where: { id: c.ball_id },
      select: { id: true, match_id: true, cycle_id: true, innings: true, seq: true },
    });
    if (!b) continue;
    const cyc = await prisma.matchCycle.findUnique({
      where: { id: b.cycle_id },
      select: { cycle_no: true },
    });
    if (!cyc) continue;
    const key = `ai_commentary:${b.match_id}:${b.seq.toString()}`;
    const exists = await prisma.outboxEvent.findFirst({
      where: { event_key: key },
      select: { id: true },
    });
    if (!exists) {
      await prisma.$transaction((tx) =>
        enqueueOutboxEvent(tx, {
          eventKey: key,
          destination: "ai",
          matchId: b.match_id,
          cycleId: b.cycle_id,
          sourceSeq: b.seq,
          kind: "ai_commentary",
          payload: {
            schemaVersion: 1,
            matchId: b.match_id,
            cycleId: b.cycle_id,
            cycleNo: cyc.cycle_no,
            innings: b.innings,
            ballSeq: toSafeNumber(b.seq, "seq"),
            ballId: b.id,
          },
        }),
      );
      commentaryRequeued += 1;
    }
  }

  const pendingSummaries = await prisma.inningsSummary.findMany({
    where: { status: "pending" },
    take: 20,
    include: {
      ref_innings_id: {
        select: {
          id: true,
          cycle_id: true,
          innings_no: true,
          final_seq: true,
          ref_cycle_id: { select: { match_id: true, cycle_no: true } },
        },
      },
    },
  });

  for (const s of pendingSummaries) {
    const inn = s.ref_innings_id;
    if (params.matchId && inn.ref_cycle_id.match_id !== params.matchId) continue;
    const key = `ai_summary:${inn.cycle_id}:${inn.innings_no}`;
    const exists = await prisma.outboxEvent.findFirst({
      where: { event_key: key },
      select: { id: true },
    });
    if (!exists) {
      await prisma.$transaction((tx) =>
        enqueueOutboxEvent(tx, {
          eventKey: key,
          destination: "ai",
          matchId: inn.ref_cycle_id.match_id,
          cycleId: inn.cycle_id,
          sourceSeq: inn.final_seq ?? 0n,
          kind: "ai_innings_summary",
          payload: {
            schemaVersion: 1,
            matchId: inn.ref_cycle_id.match_id,
            cycleId: inn.cycle_id,
            cycleNo: inn.ref_cycle_id.cycle_no,
            innings: inn.innings_no,
            inningsId: inn.id,
            finalSeq: inn.final_seq ? toSafeNumber(inn.final_seq, "finalSeq") : 0,
          },
        }),
      );
      summariesRequeued += 1;
    }
  }

  return { commentaryRequeued, summariesRequeued };
}
