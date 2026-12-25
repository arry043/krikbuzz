import type {
  LeaderboardEntry,
  LeaderboardResponse,
  MyPredictionsResponse,
  Prediction,
  PredictionDistributionResponse,
} from "@krikbuzz/contracts";
import {
  classifyOverBucket,
  computeAccuracyPercent,
  evaluateAchievements,
  scorePrediction,
  type AchievementDefinition,
  type PredictionBucketWire,
} from "@krikbuzz/cricket-engine";
import type { Prisma, PrismaClient } from "@prisma/client";
import { isUniqueConstraintError } from "../errors";
import {
  enqueueOutboxEvent,
  lockMatchStateRow,
  lockOverRow,
  runSerializableRetryTransaction,
} from "../transactions";
import { toSafeNumber } from "../utilities/bigint";

export class PredictionDomainError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PredictionDomainError";
  }
}

/**
 * Settles all pending predictions for a completed over (6 legal balls) inside the
 * authoritative delivery transaction. Only predictions transitioning pending -> settled
 * update leaderboard_entries, guaranteeing idempotency.
 */
export async function settleCompletedOverPredictions(
  tx: Prisma.TransactionClient,
  params: {
    matchId: string;
    cycleUuid: string;
    cycleNo: number;
    innings: 1 | 2;
    overNo: number;
    overRuns: number;
    resolvedSeq: bigint;
    nextRevision: bigint;
  },
): Promise<number> {
  const actualBucket = classifyOverBucket(params.overRuns);

  // Atomically claim only pending predictions for this over
  const pendingRows = await tx.prediction.findMany({
    where: {
      cycle_id: params.cycleUuid,
      innings: params.innings,
      over_no: params.overNo,
      status: "pending",
    },
    orderBy: [{ created_at: "asc" }, { id: "asc" }],
  });

  if (pendingRows.length === 0) {
    return 0;
  }

  let settledCount = 0;

  for (const pred of pendingRows) {
    const scored = scorePrediction(pred.bucket as PredictionBucketWire, params.overRuns);
    const updated = await tx.prediction.updateMany({
      where: { id: pred.id, status: "pending" },
      data: {
        status: "settled",
        points: scored.points,
        resolved_seq: params.resolvedSeq,
      },
    });
    if (updated.count === 0) {
      continue;
    }
    settledCount += 1;

    const existingEntry = await tx.leaderboardEntry.findUnique({
      where: {
        cycle_id_user_id: {
          cycle_id: params.cycleUuid,
          user_id: pred.user_id,
        },
      },
    });

    const isExact = scored.outcome === "exact";
    const isClose = scored.outcome === "close";
    const isMiss = scored.outcome === "miss";
    const nextStreak = isExact ? (existingEntry?.streak ?? 0) + 1 : 0;

    if (!existingEntry) {
      await tx.leaderboardEntry.create({
        data: {
          cycle_id: params.cycleUuid,
          user_id: pred.user_id,
          points: scored.points,
          exact: isExact ? 1 : 0,
          close: isClose ? 1 : 0,
          misses: isMiss ? 1 : 0,
          streak: nextStreak,
        },
      });
    } else {
      await tx.leaderboardEntry.update({
        where: {
          cycle_id_user_id: {
            cycle_id: params.cycleUuid,
            user_id: pred.user_id,
          },
        },
        data: {
          points: { increment: scored.points },
          exact: { increment: isExact ? 1 : 0 },
          close: { increment: isClose ? 1 : 0 },
          misses: { increment: isMiss ? 1 : 0 },
          streak: nextStreak,
        },
      });
    }
  }

  if (settledCount > 0) {
    await enqueueOutboxEvent(tx, {
      eventKey: `leaderboard:${params.cycleUuid}:${params.innings}:${params.overNo}:${params.resolvedSeq}`,
      destination: "realtime",
      matchId: params.matchId,
      cycleId: params.cycleUuid,
      sourceSeq: params.resolvedSeq,
      kind: "leaderboard",
      payload: {
        type: "leaderboard",
        matchId: params.matchId,
        cycleId: params.cycleNo,
        revision: toSafeNumber(params.nextRevision, "revision"),
        actualBucket,
      },
    });
  }

  return settledCount;
}

/**
 * Voids all pending predictions for an ended innings (incomplete over or unplayed future over).
 * Preserves existing streaks and sets points = null.
 */
export async function voidUnsettledInningsPredictions(
  tx: Prisma.TransactionClient,
  params: {
    cycleUuid: string;
    innings: 1 | 2;
    resolvedSeq: bigint;
    settledAt: Date;
  },
): Promise<number> {
  const res = await tx.prediction.updateMany({
    where: {
      cycle_id: params.cycleUuid,
      innings: params.innings,
      status: "pending",
    },
    data: {
      status: "void",
      points: null,
      resolved_seq: params.resolvedSeq,
    },
  });

  // Close any open future over rows in this innings so no unplayed window remains open
  await tx.over.updateMany({
    where: {
      cycle_id: params.cycleUuid,
      innings: params.innings,
      status: "open",
    },
    data: {
      status: "settled",
      settled_at: params.settledAt,
    },
  });

  return res.count;
}

export async function submitPredictionAtomic(
  prisma: PrismaClient,
  params: {
    matchId: string;
    userId: string;
    innings: 1 | 2;
    over: number;
    bucket: PredictionBucketWire;
    cycleIdGuard?: number;
  },
): Promise<Prediction> {
  return runSerializableRetryTransaction(prisma, async (tx) => {
    const state = await lockMatchStateRow(tx, params.matchId);
    if (!state) {
      throw new PredictionDomainError(
        404,
        "MATCH_NOT_FOUND",
        `Match '${params.matchId}' was not found.`,
      );
    }

    const cycle = await tx.matchCycle.findUnique({
      where: { id: state.cycle_id },
      select: { id: true, cycle_no: true },
    });
    if (!cycle) {
      throw new PredictionDomainError(404, "MATCH_NOT_FOUND", "Active match cycle not found.");
    }

    if (params.cycleIdGuard !== undefined && params.cycleIdGuard !== cycle.cycle_no) {
      throw new PredictionDomainError(
        409,
        "STALE_CYCLE",
        `Expected cycle ${params.cycleIdGuard}, but active cycle is ${cycle.cycle_no}.`,
      );
    }

    const windowObj =
      state.window && typeof state.window === "object"
        ? (state.window as { innings?: number; over?: number; status?: string })
        : null;

    if (
      !windowObj ||
      windowObj.status !== "open" ||
      windowObj.innings !== params.innings ||
      windowObj.over !== params.over
    ) {
      throw new PredictionDomainError(
        409,
        "PREDICTION_CLOSED",
        "Predictions are closed for this over.",
      );
    }

    const overRow = await lockOverRow(tx, cycle.id, params.innings, params.over);
    if (!overRow || overRow.status !== "open" || overRow.first_seq !== null) {
      throw new PredictionDomainError(409, "PREDICTION_CLOSED", "This over has already started.");
    }

    try {
      const created = await tx.prediction.create({
        data: {
          user_id: params.userId,
          cycle_id: cycle.id,
          innings: params.innings,
          over_no: params.over,
          bucket: params.bucket,
          status: "pending",
          points: null,
          resolved_seq: null,
        },
      });

      return {
        id: created.id,
        matchId: params.matchId,
        cycleId: cycle.cycle_no,
        innings: created.innings as 1 | 2,
        over: created.over_no,
        bucket: created.bucket as PredictionBucketWire,
        status: "pending",
        points: null,
        resolvedSeq: null,
      };
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new PredictionDomainError(
          409,
          "DUPLICATE_PREDICTION",
          "You have already submitted a prediction for this over.",
        );
      }
      throw err;
    }
  });
}

export async function getMatchLeaderboard(
  prisma: PrismaClient,
  params: {
    matchId: string;
    scope: "cycle" | "all";
    cycleId?: number;
  },
): Promise<LeaderboardResponse | null> {
  const state = await prisma.matchState.findUnique({
    where: { match_id: params.matchId },
    select: { cycle_id: true, revision: true },
  });
  if (!state) return null;

  const revision = toSafeNumber(state.revision, "revision");

  if (params.scope === "all") {
    const grouped = await prisma.leaderboardEntry.groupBy({
      by: ["user_id"],
      where: {
        ref_cycle_id: { match_id: params.matchId },
      },
      _sum: {
        points: true,
        exact: true,
        close: true,
        misses: true,
      },
    });

    const userIds = grouped.map((g) => g.user_id);
    const [users, activeEntries] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, avatar: true },
      }),
      prisma.leaderboardEntry.findMany({
        where: { cycle_id: state.cycle_id, user_id: { in: userIds } },
        select: { user_id: true, streak: true },
      }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const streakMap = new Map(activeEntries.map((e) => [e.user_id, e.streak]));

    const sorted = grouped
      .map((g) => ({
        userId: g.user_id,
        name: userMap.get(g.user_id)?.name ?? "Fan",
        avatar: userMap.get(g.user_id)?.avatar ?? null,
        points: g._sum.points ?? 0,
        exact: g._sum.exact ?? 0,
        close: g._sum.close ?? 0,
        misses: g._sum.misses ?? 0,
        streak: streakMap.get(g.user_id) ?? 0,
      }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.exact !== a.exact) return b.exact - a.exact;
        return a.userId.localeCompare(b.userId);
      });

    const leaderboard: LeaderboardEntry[] = sorted.map((row, idx) => ({
      rank: idx + 1,
      ...row,
    }));

    return {
      matchId: params.matchId,
      cycleId: null,
      revision,
      leaderboard,
    };
  }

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

  const rows = await prisma.leaderboardEntry.findMany({
    where: { cycle_id: cycle.id },
    orderBy: [{ points: "desc" }, { exact: "desc" }, { user_id: "asc" }],
    include: {
      ref_user_id: {
        select: { id: true, name: true, avatar: true },
      },
    },
  });

  const leaderboard: LeaderboardEntry[] = rows.map((r, idx) => ({
    rank: idx + 1,
    userId: r.user_id,
    name: r.ref_user_id.name,
    avatar: r.ref_user_id.avatar ?? null,
    points: r.points,
    exact: r.exact,
    close: r.close,
    misses: r.misses,
    streak: r.streak,
  }));

  return {
    matchId: params.matchId,
    cycleId: cycle.cycle_no,
    revision,
    leaderboard,
  };
}

export async function getPredictionDistribution(
  prisma: PrismaClient,
  params: {
    matchId: string;
    userId?: string;
    cycleId?: number;
    innings?: 1 | 2;
    over?: number;
  },
): Promise<{
  allowed: boolean;
  data: PredictionDistributionResponse;
} | null> {
  const state = await prisma.matchState.findUnique({
    where: { match_id: params.matchId },
    select: { cycle_id: true, window: true },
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

  const windowObj =
    state.window && typeof state.window === "object"
      ? (state.window as { innings?: 1 | 2; over?: number })
      : null;

  const targetInnings = params.innings ?? windowObj?.innings ?? 1;
  const targetOver = params.over ?? windowObj?.over ?? 1;

  const overRow = await prisma.over.findUnique({
    where: {
      cycle_id_innings_over_no: {
        cycle_id: cycle.id,
        innings: targetInnings,
        over_no: targetOver,
      },
    },
    select: { status: true },
  });

  const isLocked = !overRow || overRow.status !== "open";
  let hasVoted = false;
  if (params.userId) {
    const existing = await prisma.prediction.findUnique({
      where: {
        user_id_cycle_id_innings_over_no: {
          user_id: params.userId,
          cycle_id: cycle.id,
          innings: targetInnings,
          over_no: targetOver,
        },
      },
      select: { id: true },
    });
    hasVoted = existing !== null;
  }

  if (!isLocked && !hasVoted) {
    return {
      allowed: false,
      data: {
        innings: targetInnings,
        over: targetOver,
        total: 0,
        counts: { "0-5": 0, "6-10": 0, "11+": 0 },
      },
    };
  }

  const countsRaw = await prisma.prediction.groupBy({
    by: ["bucket"],
    where: {
      cycle_id: cycle.id,
      innings: targetInnings,
      over_no: targetOver,
    },
    _count: { _all: true },
  });

  const counts = { "0-5": 0, "6-10": 0, "11+": 0 };
  let total = 0;
  for (const row of countsRaw) {
    const c = row._count._all;
    if (row.bucket === "0-5" || row.bucket === "6-10" || row.bucket === "11+") {
      counts[row.bucket] = c;
      total += c;
    }
  }

  return {
    allowed: true,
    data: {
      innings: targetInnings,
      over: targetOver,
      total,
      counts,
    },
  };
}

export async function getMyPredictions(
  prisma: PrismaClient,
  params: {
    matchId: string;
    userId: string;
    cycleId?: number;
    innings?: 1 | 2;
    status?: "pending" | "settled" | "void";
    cursorCreatedAt?: string;
    limit?: number;
  },
): Promise<MyPredictionsResponse | null> {
  const match = await prisma.match.findUnique({
    where: { id: params.matchId },
    select: { id: true },
  });
  if (!match) return null;

  let cycleUuidFilter: string | undefined;
  if (params.cycleId !== undefined) {
    const cycle = await prisma.matchCycle.findUnique({
      where: { match_id_cycle_no: { match_id: params.matchId, cycle_no: params.cycleId } },
      select: { id: true },
    });
    if (!cycle) {
      return { predictions: [], nextCursor: null };
    }
    cycleUuidFilter = cycle.id;
  }

  const limit = Math.max(1, Math.min(params.limit ?? 30, 100));

  const rows = await prisma.prediction.findMany({
    where: {
      user_id: params.userId,
      parent: {
        parent: {
          ref_cycle_id: {
            match_id: params.matchId,
            ...(cycleUuidFilter ? { id: cycleUuidFilter } : {}),
          },
        },
      },
      ...(params.innings ? { innings: params.innings } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.cursorCreatedAt ? { created_at: { lt: new Date(params.cursorCreatedAt) } } : {}),
    },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: limit + 1,
    include: {
      parent: {
        select: {
          parent: {
            select: {
              ref_cycle_id: { select: { cycle_no: true } },
            },
          },
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor =
    hasMore && page.length > 0 ? page[page.length - 1]!.created_at.toISOString() : null;

  const predictions: Prediction[] = page.map((r) => ({
    id: r.id,
    matchId: params.matchId,
    cycleId: r.parent.parent.ref_cycle_id.cycle_no,
    innings: r.innings as 1 | 2,
    over: r.over_no,
    bucket: r.bucket as PredictionBucketWire,
    status: r.status as Prediction["status"],
    points: r.points as 0 | 3 | 10 | null,
    resolvedSeq: r.resolved_seq !== null ? toSafeNumber(r.resolved_seq, "resolved_seq") : null,
  }));

  return { predictions, nextCursor };
}

export interface PersonalPredictionStats {
  matchId: string;
  totalSubmitted: number;
  totalPending: number;
  totalSettled: number;
  totalExact: number;
  totalClose: number;
  totalMisses: number;
  totalVoid: number;
  totalPoints: number;
  currentStreak: number;
  longestStreak: number;
  accuracyPercent: number | null;
  accuracyByBucket: Record<
    PredictionBucketWire,
    { settled: number; exact: number; accuracyPercent: number | null }
  >;
  currentCycleRank: number | null;
  allTimeRank: number | null;
  achievements: AchievementDefinition[];
}

export async function getMyPredictionStats(
  prisma: PrismaClient,
  matchId: string,
  userId: string,
): Promise<PersonalPredictionStats | null> {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) return null;

  const [allPreds, cycleBoard, allTimeBoard] = await Promise.all([
    prisma.prediction.findMany({
      where: {
        user_id: userId,
        parent: { parent: { ref_cycle_id: { match_id: matchId } } },
      },
      orderBy: [{ resolved_seq: "asc" }, { created_at: "asc" }],
    }),
    getMatchLeaderboard(prisma, { matchId, scope: "cycle" }),
    getMatchLeaderboard(prisma, { matchId, scope: "all" }),
  ]);

  let totalPending = 0;
  let totalSettled = 0;
  let totalExact = 0;
  let totalClose = 0;
  let totalMisses = 0;
  let totalVoid = 0;
  let totalPoints = 0;
  let currentStreak = 0;
  let longestStreak = 0;

  const byBucket: Record<PredictionBucketWire, { settled: number; exact: number }> = {
    "0-5": { settled: 0, exact: 0 },
    "6-10": { settled: 0, exact: 0 },
    "11+": { settled: 0, exact: 0 },
  };

  for (const p of allPreds) {
    if (p.status === "pending") {
      totalPending += 1;
      continue;
    }
    if (p.status === "void") {
      totalVoid += 1;
      continue;
    }
    totalSettled += 1;
    const pts = p.points ?? 0;
    totalPoints += pts;

    const bucketKey = p.bucket as PredictionBucketWire;
    if (byBucket[bucketKey]) {
      byBucket[bucketKey].settled += 1;
      if (pts === 10) byBucket[bucketKey].exact += 1;
    }

    if (pts === 10) {
      totalExact += 1;
      currentStreak += 1;
      if (currentStreak > longestStreak) longestStreak = currentStreak;
    } else if (pts === 3) {
      totalClose += 1;
      currentStreak = 0;
    } else {
      totalMisses += 1;
      currentStreak = 0;
    }
  }

  const currentCycleRank = cycleBoard?.leaderboard.find((e) => e.userId === userId)?.rank ?? null;
  const allTimeRank = allTimeBoard?.leaderboard.find((e) => e.userId === userId)?.rank ?? null;

  return {
    matchId,
    totalSubmitted: allPreds.length,
    totalPending,
    totalSettled,
    totalExact,
    totalClose,
    totalMisses,
    totalVoid,
    totalPoints,
    currentStreak,
    longestStreak,
    accuracyPercent: computeAccuracyPercent(totalExact, totalSettled),
    accuracyByBucket: {
      "0-5": {
        ...byBucket["0-5"],
        accuracyPercent: computeAccuracyPercent(byBucket["0-5"].exact, byBucket["0-5"].settled),
      },
      "6-10": {
        ...byBucket["6-10"],
        accuracyPercent: computeAccuracyPercent(byBucket["6-10"].exact, byBucket["6-10"].settled),
      },
      "11+": {
        ...byBucket["11+"],
        accuracyPercent: computeAccuracyPercent(byBucket["11+"].exact, byBucket["11+"].settled),
      },
    },
    currentCycleRank,
    allTimeRank,
    achievements: evaluateAchievements({
      totalSubmitted: allPreds.length,
      totalExact,
      longestStreak,
      totalPoints,
    }),
  };
}

export async function reconcilePredictionsAndLeaderboard(prisma: PrismaClient): Promise<{
  ok: boolean;
  checkedEntries: number;
  mismatches: string[];
}> {
  const entries = await prisma.leaderboardEntry.findMany();
  const mismatches: string[] = [];

  for (const entry of entries) {
    const preds = await prisma.prediction.findMany({
      where: {
        cycle_id: entry.cycle_id,
        user_id: entry.user_id,
        status: "settled",
      },
      orderBy: [{ resolved_seq: "asc" }, { created_at: "asc" }],
    });

    let sumPoints = 0;
    let exact = 0;
    let close = 0;
    let misses = 0;
    let streak = 0;

    for (const p of preds) {
      const pts = p.points ?? 0;
      sumPoints += pts;
      if (pts === 10) {
        exact += 1;
        streak += 1;
      } else if (pts === 3) {
        close += 1;
        streak = 0;
      } else {
        misses += 1;
        streak = 0;
      }
    }

    if (
      entry.points !== sumPoints ||
      entry.exact !== exact ||
      entry.close !== close ||
      entry.misses !== misses ||
      entry.streak !== streak
    ) {
      mismatches.push(
        `cycle=${entry.cycle_id} user=${entry.user_id}: stored(${entry.points},${entry.exact},${entry.close},${entry.misses},${entry.streak}) != computed(${sumPoints},${exact},${close},${misses},${streak})`,
      );
    }
  }

  return {
    ok: mismatches.length === 0,
    checkedEntries: entries.length,
    mismatches,
  };
}
