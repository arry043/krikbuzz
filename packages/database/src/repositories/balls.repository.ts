import type { Ball } from "@krikbuzz/contracts";
import type { MatchRoster } from "@krikbuzz/cricket-engine";
import type { Prisma } from "@prisma/client";
import type { DbClient } from "../transactions";
import { toSafeNumber } from "../utilities/bigint";

export interface BallWithCycleRow {
  id: string;
  match_id: string;
  cycle_id: string;
  innings: number;
  over_no: number;
  seq: bigint;
  delivery_in_over: number;
  striker: string;
  non_striker: string;
  bowler: string;
  bat_runs: number;
  extras: number;
  extra_type: string | null;
  is_legal: boolean;
  dismissed_id: string | null;
  dismissal: string | null;
  shot: Prisma.JsonValue | null;
  score: Prisma.JsonValue;
  occurred_at: Date;
  ref_striker: { name: string };
  ref_non_striker: { name: string };
  ref_bowler: { name: string };
  ref_dismissed_id: { name: string } | null;
}

function resolvePlayerNameFromRoster(roster: MatchRoster | null, playerId: string): string | null {
  if (!roster) return null;
  for (const team of Object.values(roster.teams)) {
    const found = team.players.find((p) => p.id === playerId);
    if (found) return found.name;
  }
  return null;
}

export function mapBallRowToDto(
  row: BallWithCycleRow,
  cycleNo: number,
  roster: MatchRoster | null = null,
): Ball {
  const strikerName = resolvePlayerNameFromRoster(roster, row.striker) ?? row.ref_striker.name;
  const nonStrikerName =
    resolvePlayerNameFromRoster(roster, row.non_striker) ?? row.ref_non_striker.name;
  const bowlerName = resolvePlayerNameFromRoster(roster, row.bowler) ?? row.ref_bowler.name;

  let parsedDismissal: Ball["dismissal"] = null;
  if (row.dismissal) {
    try {
      const raw = JSON.parse(row.dismissal) as {
        kind: NonNullable<Ball["dismissal"]>["kind"];
        batter: string;
        creditedBowler: string | null;
        fielders: string[];
      };
      parsedDismissal = {
        kind: raw.kind,
        batter: raw.batter,
        creditedBowler: raw.creditedBowler ?? null,
        fielders: Array.isArray(raw.fielders) ? raw.fielders : [],
      };
    } catch {
      parsedDismissal = {
        kind: "bowled",
        batter: row.ref_dismissed_id?.name ?? strikerName,
        creditedBowler: bowlerName,
        fielders: [],
      };
    }
  }

  const score = row.score as Ball["score"];
  const shot = row.shot as Ball["shot"] | null;

  return {
    type: "ball",
    matchId: row.match_id,
    cycleId: cycleNo,
    seq: toSafeNumber(row.seq, "seq"),
    innings: row.innings as 1 | 2,
    over: row.over_no,
    ball: score.legalBalls % 6 === 0 && row.is_legal ? 6 : score.legalBalls % 6,
    deliveryInOver: row.delivery_in_over,
    striker: strikerName,
    nonStriker: nonStrikerName,
    bowler: bowlerName,
    runs: row.bat_runs + row.extras,
    batRuns: row.bat_runs,
    extras: row.extras,
    extraType: (row.extra_type as Ball["extraType"]) ?? null,
    isLegal: row.is_legal,
    isWicket: row.dismissed_id !== null,
    dismissal: parsedDismissal,
    ...(shot ? { shot } : {}),
    score,
    timestamp: row.occurred_at.toISOString(),
  };
}

/**
 * Fetches committed balls in ascending seq order for since < seq <= highWatermark
 * in bounded batches across cycle boundaries.
 */
export async function findBallsInRange(
  db: DbClient,
  params: {
    matchId: string;
    sinceSeq: bigint;
    highWatermark: bigint;
    batchSize?: number;
  },
): Promise<Ball[]> {
  const batchSize = Math.max(1, Math.min(params.batchSize ?? 500, 1000));
  const result: Ball[] = [];
  let cursor = params.sinceSeq;

  const cycleCache = new Map<string, { cycleNo: number; roster: MatchRoster | null }>();

  while (cursor < params.highWatermark) {
    const rows = await db.ball.findMany({
      where: {
        match_id: params.matchId,
        seq: {
          gt: cursor,
          lte: params.highWatermark,
        },
      },
      orderBy: { seq: "asc" },
      take: batchSize,
      include: {
        ref_striker: { select: { name: true } },
        ref_non_striker: { select: { name: true } },
        ref_bowler: { select: { name: true } },
        ref_dismissed_id: { select: { name: true } },
      },
    });

    if (rows.length === 0) {
      break;
    }

    const missingCycleIds = Array.from(
      new Set(rows.map((r) => r.cycle_id).filter((id) => !cycleCache.has(id))),
    );

    if (missingCycleIds.length > 0) {
      const cycles = await db.matchCycle.findMany({
        where: { id: { in: missingCycleIds } },
        select: { id: true, cycle_no: true, roster: true },
      });
      for (const c of cycles) {
        cycleCache.set(c.id, {
          cycleNo: c.cycle_no,
          roster: (c.roster as unknown as MatchRoster) ?? null,
        });
      }
    }

    for (const row of rows) {
      const cycleInfo = cycleCache.get(row.cycle_id);
      result.push(mapBallRowToDto(row, cycleInfo?.cycleNo ?? 1, cycleInfo?.roster ?? null));
      cursor = row.seq;
    }

    if (rows.length < batchSize) {
      break;
    }
  }

  return result;
}
