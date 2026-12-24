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
