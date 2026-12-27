import type {
  MatchStatisticsResponse,
  MatchSummary,
  PartnershipsResponse,
  ScorecardResponse,
} from "@krikbuzz/contracts";
import {
  computeEconomy,
  computeRequiredRunRate,
  computeRunRate,
  computeStrikeRate,
  formatOvers,
  type MatchRoster,
  type MatchSnapshotState,
} from "@krikbuzz/cricket-engine";
import { Prisma, type PrismaClient } from "@prisma/client";
import { toSafeNumber } from "../utilities/bigint";

function resolvePlayerName(roster: MatchRoster, playerId: string): string {
  for (const team of Object.values(roster.teams)) {
    const found = team.players.find((p) => p.id === playerId);
    if (found) return found.name;
  }
  return "Player";
}

function buildMatchSummaryFromState(params: {
  matchId: string;
  title: string;
  format: string;
  status: string;
  cycleNo: number;
  lastSeq: bigint;
  snapshot: MatchSnapshotState;
  roster: MatchRoster;
  window: unknown;
  updatedAt: Date;
}): MatchSummary {
  const s = params.snapshot;
  const runsNeeded = s.target !== null ? Math.max(0, s.target - s.runs) : null;
  const remainingBalls = Math.max(0, 120 - s.legalBalls);
  const reqRunRate =
    runsNeeded !== null ? computeRequiredRunRate(runsNeeded, remainingBalls) : null;

  const predictionWindow =
    params.window && typeof params.window === "object"
      ? (params.window as MatchSummary["predictionWindow"])
      : null;

  return {
    id: params.matchId,
    title: params.title,
    format: params.format as "T20",
    simulated: true,
    status: params.status as MatchSummary["status"],
    cycleId: params.cycleNo,
    lastSeq: toSafeNumber(params.lastSeq, "lastSeq"),
    innings: s.innings,
    over: s.over,
    battingTeam: params.roster.teams[s.battingTeamId]?.name ?? "India",
    bowlingTeam: params.roster.teams[s.bowlingTeamId]?.name ?? "Australia",
    striker: resolvePlayerName(params.roster, s.strikerId),
    nonStriker: resolvePlayerName(params.roster, s.nonStrikerId),
    bowler: resolvePlayerName(params.roster, s.bowlerId),
    target: s.target,
    requiredRunRate: reqRunRate,
    score: {
      runs: s.runs,
      wickets: s.wickets,
      legalBalls: s.legalBalls,
      overs: formatOvers(s.legalBalls),
      runRate: computeRunRate(s.runs, s.legalBalls),
    },
    predictionWindow,
    updatedAt: params.updatedAt.toISOString(),
  };
}

export async function getMatchSummaries(prisma: PrismaClient): Promise<MatchSummary[]> {
  const states = await prisma.matchState.findMany({
    orderBy: { created_at: "asc" },
    include: {
      ref_match_id: true,
      ref_cycle_id: true,
    },
  });

  return states.map((st) =>
    buildMatchSummaryFromState({
      matchId: st.match_id,
      title: st.ref_match_id.title,
      format: st.ref_match_id.format,
      status: st.ref_match_id.status,
      cycleNo: st.ref_cycle_id.cycle_no,
      lastSeq: st.last_seq,
      snapshot: st.snapshot as unknown as MatchSnapshotState,
      roster: st.ref_cycle_id.roster as unknown as MatchRoster,
      window: st.window,
      updatedAt: st.created_at,
    }),
  );
}

export async function getMatchSummary(
  prisma: PrismaClient,
  matchId: string,
): Promise<MatchSummary | null> {
  const st = await prisma.matchState.findUnique({
    where: { match_id: matchId },
    include: {
      ref_match_id: true,
      ref_cycle_id: true,
    },
  });
  if (!st) return null;

  const latestBall = await prisma.ball.findFirst({
    where: { match_id: matchId },
    orderBy: { seq: "desc" },
    select: { occurred_at: true },
  });

  return buildMatchSummaryFromState({
    matchId: st.match_id,
    title: st.ref_match_id.title,
    format: st.ref_match_id.format,
    status: st.ref_match_id.status,
    cycleNo: st.ref_cycle_id.cycle_no,
    lastSeq: st.last_seq,
    snapshot: st.snapshot as unknown as MatchSnapshotState,
    roster: st.ref_cycle_id.roster as unknown as MatchRoster,
    window: st.window,
    updatedAt: latestBall?.occurred_at ?? st.created_at,
  });
}

export async function getMatchScorecard(
  prisma: PrismaClient,
  matchId: string,
  requestedCycleNo?: number,
): Promise<ScorecardResponse | null> {
  return prisma.$transaction(
    async (tx) => {
      const state = await tx.matchState.findUnique({
        where: { match_id: matchId },
        include: { ref_cycle_id: true },
      });
      if (!state) return null;

      const cycle =
        requestedCycleNo !== undefined
          ? await tx.matchCycle.findUnique({
              where: {
                match_id_cycle_no: { match_id: matchId, cycle_no: requestedCycleNo },
              },
            })
          : state.ref_cycle_id;

      if (!cycle) return null;

      const roster = cycle.roster as unknown as MatchRoster;
      const snapshot = state.snapshot as unknown as MatchSnapshotState;
      const isCurrentCycle = cycle.id === state.cycle_id;

      const inningsRows = await tx.innings.findMany({
        where: { cycle_id: cycle.id },
        orderBy: { innings_no: "asc" },
        include: {
          ref_batting_team: true,
          via_BattingStat_innings_id: true,
          via_BowlingStat_innings_id: true,
        },
      });

      const cycleBalls = await tx.ball.findMany({
        where: { cycle_id: cycle.id },
        orderBy: { seq: "asc" },
        select: {
          innings: true,
          seq: true,
          extras: true,
          extra_type: true,
          is_legal: true,
          dismissed_id: true,
          dismissal: true,
          score: true,
        },
      });

      const innings = inningsRows.map((inn) => {
        const teamRoster = roster.teams[inn.batting_team];
        const orderedPlayers = [...(teamRoster?.players ?? [])].sort(
          (a, b) => a.skill.battingOrder - b.skill.battingOrder,
        );
        const statByPlayer = new Map(inn.via_BattingStat_innings_id.map((b) => [b.player_id, b]));

        const batting = orderedPlayers
          .filter((p) => statByPlayer.has(p.id))
          .map((p) => {
            const stat = statByPlayer.get(p.id)!;
            const dismissal =
              stat.dismissal as ScorecardResponse["innings"][number]["batting"][number]["dismissal"];
            const isOut = dismissal !== null;
            const onStrike =
              isCurrentCycle &&
              inn.innings_no === snapshot.innings &&
              !isOut &&
              snapshot.strikerId === p.id;
            const dismissalText = dismissal
              ? dismissal.kind === "bowled"
                ? `b ${dismissal.creditedBowler ?? ""}`
                : dismissal.kind === "caught"
                  ? `c ${dismissal.fielders[0] ?? "sub"} b ${dismissal.creditedBowler ?? ""}`
                  : dismissal.kind === "lbw"
                    ? `lbw b ${dismissal.creditedBowler ?? ""}`
                    : dismissal.kind === "stumped"
                      ? `st ${dismissal.fielders[0] ?? "wk"} b ${dismissal.creditedBowler ?? ""}`
                      : `run out (${dismissal.fielders[0] ?? "sub"})`
              : null;

            return {
              player: p.name,
              runs: stat.runs,
              balls: stat.balls,
              fours: stat.fours,
              sixes: stat.sixes,
              strikeRate: computeStrikeRate(stat.runs, stat.balls),
              isOut,
              onStrike,
              dismissalText,
              dismissal,
            };
          });

        const yetToBat = orderedPlayers.filter((p) => !statByPlayer.has(p.id)).map((p) => p.name);

        const bowling = inn.via_BowlingStat_innings_id.map((bw) => ({
          player: resolvePlayerName(roster, bw.player_id),
          overs: formatOvers(bw.legal_balls),
          legalBalls: bw.legal_balls,
          maidens: bw.maidens,
          runs: bw.conceded,
          wickets: bw.wickets,
          economy: computeEconomy(bw.conceded, bw.legal_balls),
          isCurrentBowler:
            isCurrentCycle &&
            inn.innings_no === snapshot.innings &&
            snapshot.bowlerId === bw.player_id,
        }));

        const innBalls = cycleBalls.filter((b) => b.innings === inn.innings_no);
        let wides = 0;
        let noBalls = 0;
        let byes = 0;
        let legByes = 0;
        const fallOfWickets: ScorecardResponse["innings"][number]["fallOfWickets"] = [];
        let wicketNumber = 0;

        for (const b of innBalls) {
          if (b.extra_type === "wide") wides += b.extras;
          else if (b.extra_type === "no_ball") noBalls += b.extras;
          else if (b.extra_type === "bye") byes += b.extras;
          else if (b.extra_type === "leg_bye") legByes += b.extras;

          if (b.dismissed_id) {
            wicketNumber += 1;
            const bScore = b.score as { runs: number; overs: string };
            fallOfWickets.push({
              wicketNumber,
              runs: bScore.runs,
              overs: bScore.overs,
              batter: resolvePlayerName(roster, b.dismissed_id),
              seq: toSafeNumber(b.seq, "seq"),
            });
          }
        }

        return {
          innings: inn.innings_no as 1 | 2,
          team: inn.ref_batting_team.name,
          score: {
            runs: inn.runs,
            wickets: inn.wickets,
            legalBalls: inn.legal_balls,
            overs: formatOvers(inn.legal_balls),
            runRate: computeRunRate(inn.runs, inn.legal_balls),
          },
          batting,
          bowling,
          extras: {
            total: wides + noBalls + byes + legByes,
            wides,
            noBalls,
            byes,
            legByes,
          },
          fallOfWickets,
          yetToBat,
        };
      });

      return {
        cycleId: cycle.cycle_no,
        lastSeq: toSafeNumber(cycle.end_seq ?? state.last_seq, "lastSeq"),
        innings,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

export async function getMatchPartnerships(
  prisma: PrismaClient,
  matchId: string,
  requestedCycleNo?: number,
  requestedInnings?: 1 | 2,
): Promise<PartnershipsResponse | null> {
  return prisma.$transaction(
    async (tx) => {
      const state = await tx.matchState.findUnique({
        where: { match_id: matchId },
        include: { ref_cycle_id: true },
      });
      if (!state) return null;

      const cycle =
        requestedCycleNo !== undefined
          ? await tx.matchCycle.findUnique({
              where: {
                match_id_cycle_no: { match_id: matchId, cycle_no: requestedCycleNo },
              },
            })
          : state.ref_cycle_id;
      if (!cycle) return null;

      const roster = cycle.roster as unknown as MatchRoster;
      const snapshot = state.snapshot as unknown as MatchSnapshotState;
      const targetInnings = requestedInnings ?? snapshot.innings;

      const inningsRow = await tx.innings.findUnique({
        where: {
          cycle_id_innings_no: { cycle_id: cycle.id, innings_no: targetInnings },
        },
      });
      if (!inningsRow) {
        return {
          cycleId: cycle.cycle_no,
          innings: targetInnings,
          partnerships: [],
        };
      }

      const rows = await tx.partnership.findMany({
        where: { innings_id: inningsRow.id },
        orderBy: { start_seq: "asc" },
      });

      return {
        cycleId: cycle.cycle_no,
        innings: targetInnings,
        partnerships: rows.map((p) => ({
          batters: [
            resolvePlayerName(roster, p.first_player),
            resolvePlayerName(roster, p.second_player),
          ] as [string, string],
          runs: p.runs,
          balls: p.balls,
          startSeq: toSafeNumber(p.start_seq, "start_seq"),
          endSeq: p.end_seq !== null ? toSafeNumber(p.end_seq, "end_seq") : null,
        })),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

export async function getMatchStatistics(
  prisma: PrismaClient,
  matchId: string,
  requestedCycleNo?: number,
): Promise<MatchStatisticsResponse | null> {
  return prisma.$transaction(
    async (tx) => {
      const state = await tx.matchState.findUnique({
        where: { match_id: matchId },
        include: { ref_cycle_id: true },
      });
      if (!state) return null;

      const cycle =
        requestedCycleNo !== undefined
          ? await tx.matchCycle.findUnique({
              where: {
                match_id_cycle_no: { match_id: matchId, cycle_no: requestedCycleNo },
              },
            })
          : state.ref_cycle_id;
      if (!cycle) return null;

      const roster = cycle.roster as unknown as MatchRoster;
      const [oversRows, ballsRows] = await Promise.all([
        tx.over.findMany({
          where: { cycle_id: cycle.id, status: { in: ["started", "settled", "void"] } },
          orderBy: [{ innings: "asc" }, { over_no: "asc" }],
        }),
        tx.ball.findMany({
          where: { cycle_id: cycle.id },
          orderBy: { seq: "asc" },
        }),
      ]);

      const wicketsByInningsOver = new Map<string, number>();
      const scoringDistribution = {
        dots: 0,
        singles: 0,
        doubles: 0,
        triples: 0,
        fours: 0,
        sixes: 0,
        extras: 0,
      };
      const shots: MatchStatisticsResponse["shots"] = [];
      const momentum: MatchStatisticsResponse["momentum"] = [];
      const rollingWindow: number[] = [];

      for (const b of ballsRows) {
        if (b.dismissed_id) {
          const key = `${b.innings}:${b.over_no}`;
          wicketsByInningsOver.set(key, (wicketsByInningsOver.get(key) ?? 0) + 1);
        }

        if (b.extra_type !== null) {
          scoringDistribution.extras += b.extras;
        }
        if (b.is_legal && b.extra_type === null) {
          if (b.bat_runs === 0) scoringDistribution.dots += 1;
          else if (b.bat_runs === 1) scoringDistribution.singles += 1;
          else if (b.bat_runs === 2) scoringDistribution.doubles += 1;
          else if (b.bat_runs === 3) scoringDistribution.triples += 1;
          else if (b.bat_runs === 4) scoringDistribution.fours += 1;
          else if (b.bat_runs === 6) scoringDistribution.sixes += 1;
        }

        const totalRuns = b.bat_runs + b.extras;
        if (b.shot && typeof b.shot === "object") {
          const sh = b.shot as { direction?: number; distance?: number };
          shots.push({
            seq: toSafeNumber(b.seq, "seq"),
            batter: resolvePlayerName(roster, b.striker),
            runs: b.bat_runs,
            direction: typeof sh.direction === "number" ? sh.direction : null,
            distance: typeof sh.distance === "number" ? sh.distance : null,
          });
        }

        rollingWindow.push(totalRuns);
        if (rollingWindow.length > 12) {
          rollingWindow.shift();
        }
        momentum.push({
          seq: toSafeNumber(b.seq, "seq"),
          rollingRuns: rollingWindow.reduce((sum, v) => sum + v, 0),
          isWicket: b.dismissed_id !== null,
        });
      }

      const overs = oversRows.map((o) => ({
        innings: o.innings as 1 | 2,
        over: o.over_no,
        runs: o.runs,
        wickets: wicketsByInningsOver.get(`${o.innings}:${o.over_no}`) ?? 0,
        legalBalls: o.legal_balls,
        isPartial: o.legal_balls < 6,
      }));

      return {
        cycleId: cycle.cycle_no,
        lastSeq: toSafeNumber(cycle.end_seq ?? state.last_seq, "lastSeq"),
        overs,
        scoringDistribution,
        shots,
        momentum,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

export type CommentaryFilter = "all" | "wickets" | "boundaries" | "sixes" | "fours" | "extras";

export interface MatchCycleListItem {
  cycleId: number;
  uuid: string;
  teamA: string;
  teamB: string;
  status: string;
  resultText: string | null;
  startedAt: string;
  completedAt: string | null;
  innings: Array<{
    innings: 1 | 2;
    battingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    status: string;
  }>;
}

export async function getMatchCycles(
  prisma: PrismaClient,
  matchId: string,
  limit = 20,
): Promise<{ matchId: string; cycles: MatchCycleListItem[] } | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });
  if (!match) return null;

  const [teams, cycles] = await Promise.all([
    prisma.team.findMany({ select: { id: true, name: true } }),
    prisma.matchCycle.findMany({
      where: { match_id: matchId },
      orderBy: { cycle_no: "desc" },
      take: Math.max(1, Math.min(limit, 50)),
      include: {
        via_Innings_cycle_id: {
          orderBy: { innings_no: "asc" },
          select: {
            innings_no: true,
            batting_team: true,
            runs: true,
            wickets: true,
            legal_balls: true,
            status: true,
          },
        },
      },
    }),
  ]);

  const teamNames = new Map(teams.map((t) => [t.id, t.name]));

  return {
    matchId,
    cycles: cycles.map((c) => {
      const resultObj =
        c.result && typeof c.result === "object"
          ? (c.result as { marginText?: string | null })
          : null;
      return {
        cycleId: c.cycle_no,
        uuid: c.id,
        teamA: teamNames.get(c.team_a) ?? "Team A",
        teamB: teamNames.get(c.team_b) ?? "Team B",
        status: c.end_seq !== null ? "completed" : "live",
        resultText: resultObj?.marginText ?? null,
        startedAt: c.created_at.toISOString(),
        completedAt: c.end_seq !== null ? c.created_at.toISOString() : null,
        innings: c.via_Innings_cycle_id.map((inn) => ({
          innings: inn.innings_no as 1 | 2,
          battingTeam: teamNames.get(inn.batting_team) ?? "Team",
          runs: inn.runs,
          wickets: inn.wickets,
          overs: formatOvers(inn.legal_balls),
          status: inn.status,
        })),
      };
    }),
  };
}

export interface CommentaryItemDto {
  matchId: string;
  cycleId: number;
  innings: 1 | 2;
  seq: number;
  over: number;
  ball: number;
  deliveryInOver: number;
  oversDisplay: string;
  striker: string;
  nonStriker: string;
  bowler: string;
  runs: number;
  batRuns: number;
  extras: number;
  extraType: "wide" | "no_ball" | "bye" | "leg_bye" | null;
  isLegal: boolean;
  isWicket: boolean;
  dismissalText: string | null;
  factualLine: string;
  aiLine: string | null;
  aiStatus: "pending" | "ready" | "failed" | null;
  score: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
  };
  timestamp: string;
}

function formatDismissalLabel(rawDismissal: string | null): string {
  if (!rawDismissal) return "out";
  try {
    const parsed = JSON.parse(rawDismissal) as {
      kind?: string;
      creditedBowler?: string | null;
      fielders?: string[];
    };
    const kind = parsed.kind ?? "out";
    const bowler = parsed.creditedBowler;
    const fielder = parsed.fielders?.[0];
    if (kind === "caught" && fielder && bowler) return `c ${fielder} b ${bowler}`;
    if (kind === "bowled" && bowler) return `b ${bowler}`;
    if (kind === "lbw" && bowler) return `lbw b ${bowler}`;
    if (kind === "stumped" && fielder && bowler) return `st ${fielder} b ${bowler}`;
    if (kind === "run_out") return fielder ? `run out (${fielder})` : "run out";
    return kind.replace("_", " ");
  } catch {
    return rawDismissal.replace("_", " ");
  }
}

function formatFactualBallLine(params: {
  bowler: string;
  striker: string;
  batRuns: number;
  extras: number;
  runs: number;
  extraType: string | null;
  isWicket: boolean;
  dismissedName: string | null;
  dismissalKind: string | null;
}): string {
  if (params.isWicket && params.dismissedName) {
    const kind = formatDismissalLabel(params.dismissalKind);
    return `WICKET! ${params.dismissedName} (${kind}) — ${params.bowler} to ${params.striker}.`;
  }
  if (params.extraType === "wide") {
    return `Wide ball. ${params.extras} extra run${params.extras === 1 ? "" : "s"} added off ${params.bowler}.`;
  }
  if (params.extraType === "no_ball") {
    return `No-ball! ${params.runs} run${params.runs === 1 ? "" : "s"} off ${params.bowler} (Free Hit next).`;
  }
  if (params.extraType === "bye") {
    return `${params.bowler} to ${params.striker}, ${params.extras} bye${params.extras === 1 ? "" : "s"}.`;
  }
  if (params.extraType === "leg_bye") {
    return `${params.bowler} to ${params.striker}, ${params.extras} leg bye${params.extras === 1 ? "" : "s"}.`;
  }
  if (params.batRuns === 6) {
    return `${params.bowler} to ${params.striker}, SIX!`;
  }
  if (params.batRuns === 4) {
    return `${params.bowler} to ${params.striker}, FOUR.`;
  }
  if (params.batRuns === 0) {
    return `${params.bowler} to ${params.striker}, no run.`;
  }
  return `${params.bowler} to ${params.striker}, ${params.batRuns} run${params.batRuns === 1 ? "" : "s"}.`;
}

export async function getMatchCommentary(
  prisma: PrismaClient,
  params: {
    matchId: string;
    cycleId?: number;
    innings?: 1 | 2;
    filter?: CommentaryFilter;
    cursorSeq?: number;
    limit?: number;
  },
): Promise<{
  matchId: string;
  cycleId: number;
  items: CommentaryItemDto[];
  nextCursor: number | null;
  hasMore: boolean;
} | null> {
  const match = await prisma.match.findUnique({
    where: { id: params.matchId },
    select: { id: true },
  });
  if (!match) return null;

  const state = await prisma.matchState.findUnique({
    where: { match_id: params.matchId },
    select: { cycle_id: true },
  });
  if (!state) return null;

  const cycle = params.cycleId
    ? await prisma.matchCycle.findUnique({
        where: { match_id_cycle_no: { match_id: params.matchId, cycle_no: params.cycleId } },
      })
    : await prisma.matchCycle.findUnique({ where: { id: state.cycle_id } });
  if (!cycle) return null;

  const players = await prisma.player.findMany({ select: { id: true, name: true } });
  const playerNames = new Map(players.map((p) => [p.id, p.name]));

  const limit = Math.max(1, Math.min(params.limit ?? 40, 100));
  const where: Prisma.BallWhereInput = {
    match_id: params.matchId,
    cycle_id: cycle.id,
    ...(params.innings ? { innings: params.innings } : {}),
    ...(params.cursorSeq ? { seq: { lt: BigInt(params.cursorSeq) } } : {}),
  };

  if (params.filter === "wickets") {
    where.dismissed_id = { not: null };
  } else if (params.filter === "boundaries") {
    where.bat_runs = { in: [4, 6] };
  } else if (params.filter === "sixes") {
    where.bat_runs = 6;
  } else if (params.filter === "fours") {
    where.bat_runs = 4;
  } else if (params.filter === "extras") {
    where.extra_type = { not: null };
  }

  const rows = await prisma.ball.findMany({
    where,
    orderBy: { seq: "desc" },
    take: limit + 1,
    include: {
      via_Commentary_ball_id: {
        select: { line: true, status: true },
      },
    },
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor =
    hasMore && pageRows.length > 0 ? toSafeNumber(pageRows[pageRows.length - 1]!.seq, "seq") : null;

  const items: CommentaryItemDto[] = pageRows.map((b) => {
    const striker = playerNames.get(b.striker) ?? "Batter";
    const nonStriker = playerNames.get(b.non_striker) ?? "Non-Striker";
    const bowler = playerNames.get(b.bowler) ?? "Bowler";
    const dismissedName = b.dismissed_id ? (playerNames.get(b.dismissed_id) ?? "Batter") : null;
    const isWicket = b.dismissed_id !== null;
    const runs = b.bat_runs + b.extras;
    const scoreObj =
      b.score && typeof b.score === "object"
        ? (b.score as { runs?: number; wickets?: number; legalBalls?: number; overs?: string })
        : {};
    const scoreLegalBalls = scoreObj.legalBalls ?? 0;
    const legalBallInOver =
      scoreLegalBalls % 6 === 0 && scoreLegalBalls > 0 ? 6 : scoreLegalBalls % 6;

    return {
      matchId: b.match_id,
      cycleId: cycle.cycle_no,
      innings: b.innings as 1 | 2,
      seq: toSafeNumber(b.seq, "seq"),
      over: b.over_no,
      ball: b.is_legal ? legalBallInOver : scoreLegalBalls % 6,
      deliveryInOver: b.delivery_in_over,
      oversDisplay: scoreObj.overs ?? formatOvers(scoreLegalBalls),
      striker,
      nonStriker,
      bowler,
      runs,
      batRuns: b.bat_runs,
      extras: b.extras,
      extraType: b.extra_type as CommentaryItemDto["extraType"],
      isLegal: b.is_legal,
      isWicket,
      dismissalText: isWicket
        ? `${dismissedName} (${(b.dismissal ?? "out").replace("_", " ")})`
        : null,
      factualLine: formatFactualBallLine({
        bowler,
        striker,
        batRuns: b.bat_runs,
        extras: b.extras,
        runs,
        extraType: b.extra_type,
        isWicket,
        dismissedName,
        dismissalKind: b.dismissal,
      }),
      aiLine:
        b.via_Commentary_ball_id?.status === "ready"
          ? (b.via_Commentary_ball_id.line ?? null)
          : null,
      aiStatus: (b.via_Commentary_ball_id?.status as CommentaryItemDto["aiStatus"]) ?? null,
      score: {
        runs: scoreObj.runs ?? 0,
        wickets: scoreObj.wickets ?? 0,
        legalBalls: scoreLegalBalls,
        overs: scoreObj.overs ?? formatOvers(scoreLegalBalls),
      },
      timestamp: b.created_at.toISOString(),
    };
  });

  return {
    matchId: params.matchId,
    cycleId: cycle.cycle_no,
    items,
    nextCursor,
    hasMore,
  };
}
