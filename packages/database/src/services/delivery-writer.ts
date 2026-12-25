import crypto from "node:crypto";
import type { Ball } from "@krikbuzz/contracts";
import {
  applyDelivery,
  computeRequiredRunRate,
  createDeterministicRng,
  createInningsInitialState,
  generateLegalOnlyOutcome,
  generateT20DeliveryOutcome,
  type DeliveryOutcome,
  type MatchRoster,
  type MatchSnapshotState,
} from "@krikbuzz/cricket-engine";
import { Prisma, type PrismaClient } from "@prisma/client";
import {
  enqueueOutboxEvent,
  lockMatchStateRow,
  lockOverRow,
  runSerializableRetryTransaction,
} from "../transactions";
import { toSafeNumber } from "../utilities/bigint";
import {
  settleCompletedOverPredictions,
  voidUnsettledInningsPredictions,
} from "./prediction.service";

export interface CommitDeliveryOptions {
  matchId: string;
  trigger: "scheduled" | "admin" | "test";
  engineMode?: "legal_only" | "full_t20";
  intervalMs?: number;
  adminActorId?: string;
  requestId?: string;
  overrideOutcome?: DeliveryOutcome;
}

export type CommitDeliveryResult =
  | {
      committed: false;
      reason: "not_due";
      nextDueAt: Date;
      lastSeq: number;
    }
  | {
      committed: true;
      ball: Ball;
      cycleId: number;
      seq: number;
      overCompleted: boolean;
      inningsCompleted: boolean;
      matchCompleted: boolean;
      newCycleNo: number | null;
      transactionDurationMs: number;
      committedAt: Date;
    };

function resolveName(roster: MatchRoster, playerId: string): string {
  for (const team of Object.values(roster.teams)) {
    const found = team.players.find((p) => p.id === playerId);
    if (found) return found.name;
  }
  return "Player";
}

/**
 * Single authoritative delivery writer shared by Simulator, Admin API, and tests.
 * Executes inside one ACID PostgreSQL transaction with row-level FOR UPDATE locking.
 * Never performs Redis or HTTP I/O inside the transaction.
 */
export async function commitNextDelivery(
  prisma: PrismaClient,
  options: CommitDeliveryOptions,
): Promise<CommitDeliveryResult> {
  const txStart = Date.now();
  const intervalMs = options.intervalMs ?? 2500;
  const engineMode = options.engineMode ?? "full_t20";

  return runSerializableRetryTransaction(prisma, async (tx) => {
    const state = await lockMatchStateRow(tx, options.matchId);
    if (!state) {
      throw new Error(`MATCH_NOT_FOUND:${options.matchId}`);
    }

    const dbNowRows = await tx.$queryRaw<Array<{ now: Date }>>`SELECT NOW() AS now`;
    const dbNow = dbNowRows[0]?.now ?? new Date();

    if (options.trigger === "scheduled" && state.next_due_at.getTime() > dbNow.getTime()) {
      return {
        committed: false,
        reason: "not_due",
        nextDueAt: state.next_due_at,
        lastSeq: toSafeNumber(state.last_seq, "last_seq"),
      };
    }

    const cycle = await tx.matchCycle.findUnique({
      where: { id: state.cycle_id },
      include: {
        ref_team_a: { select: { name: true } },
        ref_team_b: { select: { name: true } },
      },
    });
    if (!cycle) {
      throw new Error(`CYCLE_NOT_FOUND:${state.cycle_id}`);
    }

    const roster = cycle.roster as unknown as MatchRoster;
    const prevState = state.snapshot as unknown as MatchSnapshotState;

    const overRow = await lockOverRow(tx, cycle.id, prevState.innings, prevState.over);
    if (!overRow) {
      throw new Error(`OVER_NOT_FOUND:${cycle.id}:${prevState.innings}:${prevState.over}`);
    }

    const inningsRow = await tx.innings.findUnique({
      where: {
        cycle_id_innings_no: {
          cycle_id: cycle.id,
          innings_no: prevState.innings,
        },
      },
    });
    if (!inningsRow) {
      throw new Error(`INNINGS_NOT_FOUND:${cycle.id}:${prevState.innings}`);
    }

    const rng = createDeterministicRng(cycle.seed, state.rng_position);
    const outcome =
      options.overrideOutcome ??
      (engineMode === "legal_only"
        ? generateLegalOnlyOutcome(rng)
        : generateT20DeliveryOutcome(prevState, roster, rng));

    const applied = applyDelivery(prevState, roster, outcome, rng);
    const nextSeqBigInt = state.last_seq + 1n;
    const nextSeq = toSafeNumber(nextSeqBigInt, "seq");
    const occurredAt = dbNow;
    const d = applied.delivery;

    const dismissalJson = d.dismissal
      ? JSON.stringify({
          kind: d.dismissal.kind,
          batter: d.dismissal.batter,
          creditedBowler: d.dismissal.creditedBowler,
          fielders: d.dismissal.fielders,
        })
      : null;

    // 1. Persist immutable delivery + pending commentary + durable AI work intent
    const createdBall = await tx.ball.create({
      data: {
        match_id: options.matchId,
        cycle_id: cycle.id,
        innings: d.innings,
        over_no: d.over,
        seq: nextSeqBigInt,
        delivery_in_over: d.deliveryInOver,
        striker: d.strikerId,
        non_striker: d.nonStrikerId,
        bowler: d.bowlerId,
        bat_runs: d.batRuns,
        extras: d.extras,
        extra_type: d.extraType,
        is_legal: d.isLegal,
        dismissed_id: d.dismissal?.dismissedPlayerId ?? null,
        dismissal: dismissalJson,
        shot: d.shot ? (d.shot as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        score: d.score as unknown as Prisma.InputJsonValue,
        occurred_at: occurredAt,
      },
    });

    await tx.commentary.create({
      data: {
        ball_id: createdBall.id,
        status: "pending",
      },
    });

    await enqueueOutboxEvent(tx, {
      eventKey: `ai_commentary:${options.matchId}:${nextSeq}`,
      destination: "ai",
      matchId: options.matchId,
      cycleId: cycle.id,
      sourceSeq: nextSeqBigInt,
      kind: "ai_commentary",
      payload: {
        schemaVersion: 1,
        matchId: options.matchId,
        cycleId: cycle.id,
        cycleNo: cycle.cycle_no,
        innings: d.innings,
        ballSeq: nextSeq,
        ballId: createdBall.id,
      },
    });

    // 2. Update current over (void/open -> started; mark settled only when 6 legal balls complete)
    const wasOverOpen = overRow.status === "open";
    await tx.over.update({
      where: { id: overRow.id },
      data: {
        runs: applied.overRunsTotal,
        legal_balls: applied.overLegalBalls,
        first_seq: overRow.first_seq ?? nextSeqBigInt,
        ...(applied.overCompleted || applied.inningsCompleted ? { final_seq: nextSeqBigInt } : {}),
        status: applied.overCompleted ? "settled" : "started",
        ...(applied.overCompleted ? { settled_at: occurredAt } : {}),
      },
    });

    // 3. Update innings
    await tx.innings.update({
      where: { id: inningsRow.id },
      data: {
        runs: d.score.runs,
        wickets: d.score.wickets,
        legal_balls: d.score.legalBalls,
        ...(applied.inningsCompleted ? { final_seq: nextSeqBigInt } : {}),
        status: applied.inningsCompleted ? "completed" : "live",
      },
    });

    // 4. Update BattingStat (striker + non-striker run-out if applicable)
    const strikerFacedBall = d.extraType !== "wide" ? 1 : 0;
    const strikerDismissalJson =
      d.dismissal && d.dismissal.dismissedPlayerId === d.strikerId
        ? ({
            kind: d.dismissal.kind,
            batter: d.dismissal.batter,
            creditedBowler: d.dismissal.creditedBowler,
            fielders: d.dismissal.fielders,
          } as unknown as Prisma.InputJsonValue)
        : undefined;

    await tx.battingStat.upsert({
      where: {
        innings_id_player_id: {
          innings_id: inningsRow.id,
          player_id: d.strikerId,
        },
      },
      create: {
        innings_id: inningsRow.id,
        player_id: d.strikerId,
        runs: d.batRuns,
        balls: strikerFacedBall,
        fours: d.batRuns === 4 ? 1 : 0,
        sixes: d.batRuns === 6 ? 1 : 0,
        ...(strikerDismissalJson ? { dismissal: strikerDismissalJson } : {}),
      },
      update: {
        runs: { increment: d.batRuns },
        balls: { increment: strikerFacedBall },
        fours: { increment: d.batRuns === 4 ? 1 : 0 },
        sixes: { increment: d.batRuns === 6 ? 1 : 0 },
        ...(strikerDismissalJson ? { dismissal: strikerDismissalJson } : {}),
      },
    });

    // Ensure non-striker appears in batting_stats
    const nonStrikerDismissalJson =
      d.dismissal && d.dismissal.dismissedPlayerId === d.nonStrikerId
        ? ({
            kind: d.dismissal.kind,
            batter: d.dismissal.batter,
            creditedBowler: d.dismissal.creditedBowler,
            fielders: d.dismissal.fielders,
          } as unknown as Prisma.InputJsonValue)
        : undefined;

    await tx.battingStat.upsert({
      where: {
        innings_id_player_id: {
          innings_id: inningsRow.id,
          player_id: d.nonStrikerId,
        },
      },
      create: {
        innings_id: inningsRow.id,
        player_id: d.nonStrikerId,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        ...(nonStrikerDismissalJson ? { dismissal: nonStrikerDismissalJson } : {}),
      },
      update: nonStrikerDismissalJson ? { dismissal: nonStrikerDismissalJson } : {},
    });

    // 5. Update BowlingStat
    const bowlerConceded =
      d.batRuns + (d.extraType === "wide" || d.extraType === "no_ball" ? d.extras : 0);
    const bowlerWicket = d.dismissal?.creditedBowlerId === d.bowlerId ? 1 : 0;
    const bowlerDot = d.isLegal && d.runs === 0 ? 1 : 0;

    await tx.bowlingStat.upsert({
      where: {
        innings_id_player_id: {
          innings_id: inningsRow.id,
          player_id: d.bowlerId,
        },
      },
      create: {
        innings_id: inningsRow.id,
        player_id: d.bowlerId,
        legal_balls: d.isLegal ? 1 : 0,
        conceded: bowlerConceded,
        wickets: bowlerWicket,
        dots: bowlerDot,
        maidens: applied.isMaidenOver ? 1 : 0,
      },
      update: {
        legal_balls: { increment: d.isLegal ? 1 : 0 },
        conceded: { increment: bowlerConceded },
        wickets: { increment: bowlerWicket },
        dots: { increment: bowlerDot },
        maidens: { increment: applied.isMaidenOver ? 1 : 0 },
      },
    });

    // 6. Update Partnership
    const activePartnership = await tx.partnership.findFirst({
      where: { innings_id: inningsRow.id, end_seq: null },
      orderBy: { start_seq: "desc" },
    });

    if (!activePartnership) {
      await tx.partnership.create({
        data: {
          innings_id: inningsRow.id,
          first_player: d.strikerId,
          second_player: d.nonStrikerId,
          start_seq: nextSeqBigInt,
          end_seq: d.isWicket || applied.inningsCompleted ? nextSeqBigInt : null,
          runs: d.runs,
          balls: d.isLegal ? 1 : 0,
        },
      });
    } else {
      await tx.partnership.update({
        where: { id: activePartnership.id },
        data: {
          runs: { increment: d.runs },
          balls: { increment: d.isLegal ? 1 : 0 },
          ...(d.isWicket || applied.inningsCompleted ? { end_seq: nextSeqBigInt } : {}),
        },
      });
    }

    // 7. Build canonical Ball DTO
    const ballDto: Ball = {
      type: "ball",
      matchId: options.matchId,
      cycleId: cycle.cycle_no,
      seq: nextSeq,
      innings: d.innings,
      over: d.over,
      ball: d.ball,
      deliveryInOver: d.deliveryInOver,
      striker: d.strikerName,
      nonStriker: d.nonStrikerName,
      bowler: d.bowlerName,
      runs: d.runs,
      batRuns: d.batRuns,
      extras: d.extras,
      extraType: d.extraType,
      isLegal: d.isLegal,
      isWicket: d.isWicket,
      dismissal: d.dismissal
        ? {
            kind: d.dismissal.kind,
            batter: d.dismissal.batter,
            creditedBowler: d.dismissal.creditedBowler,
            fielders: d.dismissal.fielders,
          }
        : null,
      ...(d.shot ? { shot: d.shot } : {}),
      score: d.score,
      timestamp: occurredAt.toISOString(),
    };

    // 8. Enqueue durable ball outbox event
    await enqueueOutboxEvent(tx, {
      eventKey: `ball:${options.matchId}:${nextSeq}`,
      destination: "realtime",
      matchId: options.matchId,
      cycleId: cycle.id,
      sourceSeq: nextSeqBigInt,
      kind: "ball",
      payload: ballDto as unknown as Prisma.InputJsonValue,
    });

    if (d.dismissal) {
      await enqueueOutboxEvent(tx, {
        eventKey: `push:wicket:${options.matchId}:${nextSeq}`,
        destination: "push",
        matchId: options.matchId,
        cycleId: cycle.id,
        sourceSeq: nextSeqBigInt,
        kind: "wicket_push",
        payload: {
          schemaVersion: 1,
          type: "wicket",
          eventId: `wicket:${options.matchId}:${cycle.cycle_no}:${nextSeq}`,
          matchId: options.matchId,
          cycleId: cycle.cycle_no,
          ballId: createdBall.id,
          ballSeq: nextSeq,
          dismissedBatter: resolveName(roster, d.dismissal.dismissedPlayerId),
          dismissalKind: d.dismissal.kind,
          score: `${d.score.runs}/${d.score.wickets} (${d.score.overs} ov)`,
          url: `/matches/${options.matchId}?cycle=${cycle.cycle_no}&seq=${nextSeq}`,
          occurredAt: occurredAt.toISOString(),
        } as unknown as Prisma.InputJsonValue,
      });
    }

    if (wasOverOpen) {
      await enqueueOutboxEvent(tx, {
        eventKey: `prediction_locked:${cycle.id}:${d.innings}:${d.over}`,
        destination: "realtime",
        matchId: options.matchId,
        cycleId: cycle.id,
        sourceSeq: nextSeqBigInt,
        kind: "prediction_locked",
        payload: {
          type: "prediction_locked",
          matchId: options.matchId,
          cycleId: cycle.cycle_no,
          innings: d.innings,
          over: d.over,
          firstSeq: nextSeq,
        },
      });
    }

    if (applied.overCompleted) {
      const bucket =
        applied.overRunsTotal <= 5 ? "0-5" : applied.overRunsTotal <= 10 ? "6-10" : "11+";
      await enqueueOutboxEvent(tx, {
        eventKey: `over_complete:${cycle.id}:${d.innings}:${d.over}`,
        destination: "realtime",
        matchId: options.matchId,
        cycleId: cycle.id,
        sourceSeq: nextSeqBigInt,
        kind: "over_complete",
        payload: {
          type: "over_complete",
          matchId: options.matchId,
          cycleId: cycle.cycle_no,
          innings: d.innings,
          over: d.over,
          runs: applied.overRunsTotal,
          bucket,
          finalSeq: nextSeq,
        },
      });

      await settleCompletedOverPredictions(tx, {
        matchId: options.matchId,
        cycleUuid: cycle.id,
        cycleNo: cycle.cycle_no,
        innings: d.innings,
        overNo: d.over,
        overRuns: applied.overRunsTotal,
        resolvedSeq: nextSeqBigInt,
        nextRevision: state.revision + 1n,
      });
    }

    // 9. Handle next state, innings transition, or cycle rollover
    let finalSnapshot = applied.nextState;
    let activeCycleUuid = cycle.id;
    let activeCycleNo = cycle.cycle_no;
    let nextRngPos = rng.getPosition();
    let newCycleNo: number | null = null;
    let nextWindow: {
      cycleId: number;
      innings: 1 | 2;
      over: number;
      status: "open";
    } | null = null;

    if (!applied.inningsCompleted) {
      // Prepare the next eligible future over window while the current over is in progress
      const upcomingOverNo = applied.overCompleted ? finalSnapshot.over : d.over + 1;
      if (upcomingOverNo <= 20) {
        await tx.over.upsert({
          where: {
            cycle_id_innings_over_no: {
              cycle_id: cycle.id,
              innings: d.innings,
              over_no: upcomingOverNo,
            },
          },
          create: {
            cycle_id: cycle.id,
            innings: d.innings,
            over_no: upcomingOverNo,
            status: "open",
          },
          update: {},
        });
        nextWindow = {
          cycleId: cycle.cycle_no,
          innings: d.innings,
          over: upcomingOverNo,
          status: "open",
        };
      } else {
        nextWindow = null;
      }
    } else {
      // Void any incomplete current over or unplayed future over predictions in this innings
      await voidUnsettledInningsPredictions(tx, {
        cycleUuid: cycle.id,
        innings: d.innings,
        resolvedSeq: nextSeqBigInt,
        settledAt: occurredAt,
      });

      // Emit innings_complete + durable AI innings summary work intent
      await enqueueOutboxEvent(tx, {
        eventKey: `innings_complete:${cycle.id}:${d.innings}`,
        destination: "realtime",
        matchId: options.matchId,
        cycleId: cycle.id,
        sourceSeq: nextSeqBigInt,
        kind: "innings_complete",
        payload: {
          type: "innings_complete",
          matchId: options.matchId,
          cycleId: cycle.cycle_no,
          innings: d.innings,
          finalSeq: nextSeq,
          score: d.score as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.inningsSummary.upsert({
        where: { innings_id: inningsRow.id },
        create: { innings_id: inningsRow.id, status: "pending" },
        update: {},
      });

      await enqueueOutboxEvent(tx, {
        eventKey: `ai_summary:${cycle.id}:${d.innings}`,
        destination: "ai",
        matchId: options.matchId,
        cycleId: cycle.id,
        sourceSeq: nextSeqBigInt,
        kind: "ai_innings_summary",
        payload: {
          schemaVersion: 1,
          matchId: options.matchId,
          cycleId: cycle.id,
          cycleNo: cycle.cycle_no,
          innings: d.innings,
          inningsId: inningsRow.id,
          finalSeq: nextSeq,
        },
      });

      if (d.innings === 1) {
        const target = d.score.runs + 1;
        await tx.innings.create({
          data: {
            cycle_id: cycle.id,
            innings_no: 2,
            batting_team: cycle.team_b,
            bowling_team: cycle.team_a,
            target,
            status: "live",
          },
        });
        await tx.over.create({
          data: {
            cycle_id: cycle.id,
            innings: 2,
            over_no: 1,
            status: "open",
          },
        });

        finalSnapshot = createInningsInitialState({
          roster,
          innings: 2,
          battingTeamId: cycle.team_b,
          bowlingTeamId: cycle.team_a,
          target,
        });

        nextWindow = {
          cycleId: cycle.cycle_no,
          innings: 2,
          over: 1,
          status: "open",
        };
      } else if (applied.matchCompleted && applied.matchResult) {
        // Close completed cycle
        const publicResult = {
          outcome: applied.matchResult.outcome,
          winner: applied.matchResult.winnerName,
          marginText: applied.matchResult.marginText,
        };

        await tx.matchCycle.update({
          where: { id: cycle.id },
          data: {
            end_seq: nextSeqBigInt,
            result: publicResult as unknown as Prisma.InputJsonValue,
          },
        });

        await enqueueOutboxEvent(tx, {
          eventKey: `match_complete:${cycle.id}`,
          destination: "realtime",
          matchId: options.matchId,
          cycleId: cycle.id,
          sourceSeq: nextSeqBigInt,
          kind: "match_complete",
          payload: {
            type: "match_complete",
            matchId: options.matchId,
            cycleId: cycle.cycle_no,
            finalSeq: nextSeq,
            result: publicResult,
          },
        });

        // Automatic cycle rollover
        const nextCycleNo = cycle.cycle_no + 1;
        newCycleNo = nextCycleNo;
        const swapFirst = nextCycleNo % 2 === 0;
        const nextTeamA = swapFirst ? cycle.team_b : cycle.team_a;
        const nextTeamB = swapFirst ? cycle.team_a : cycle.team_b;

        const createdCycle = await tx.matchCycle.create({
          data: {
            id: crypto.randomUUID(),
            match_id: options.matchId,
            cycle_no: nextCycleNo,
            team_a: nextTeamA,
            team_b: nextTeamB,
            roster: cycle.roster as Prisma.InputJsonValue,
            rules_version: cycle.rules_version,
            seed: `${options.matchId}-cycle-${nextCycleNo}`,
            start_seq: nextSeqBigInt + 1n,
            end_seq: null,
          },
        });

        await tx.innings.create({
          data: {
            cycle_id: createdCycle.id,
            innings_no: 1,
            batting_team: nextTeamA,
            bowling_team: nextTeamB,
            status: "live",
          },
        });

        await tx.over.create({
          data: {
            cycle_id: createdCycle.id,
            innings: 1,
            over_no: 1,
            status: "open",
          },
        });

        finalSnapshot = createInningsInitialState({
          roster,
          innings: 1,
          battingTeamId: nextTeamA,
          bowlingTeamId: nextTeamB,
          target: null,
        });

        activeCycleUuid = createdCycle.id;
        activeCycleNo = createdCycle.cycle_no;
        nextRngPos = 0n;
        nextWindow = {
          cycleId: createdCycle.cycle_no,
          innings: 1,
          over: 1,
          status: "open",
        };

        await enqueueOutboxEvent(tx, {
          eventKey: `match_started:${createdCycle.id}`,
          destination: "realtime",
          matchId: options.matchId,
          cycleId: createdCycle.id,
          sourceSeq: nextSeqBigInt,
          kind: "match_started",
          payload: {
            type: "match_started",
            matchId: options.matchId,
            cycleId: createdCycle.cycle_no,
            startSeq: nextSeq + 1,
          },
        });
      }
    }

    const nextDueAt = new Date(occurredAt.getTime() + intervalMs);

    await tx.matchState.update({
      where: { id: state.id },
      data: {
        cycle_id: activeCycleUuid,
        last_seq: nextSeqBigInt,
        rng_position: nextRngPos,
        snapshot: finalSnapshot as unknown as Prisma.InputJsonValue,
        window: nextWindow ? (nextWindow as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
        next_due_at: nextDueAt,
        revision: state.revision + 1n,
      },
    });

    // Additive post-delivery state sync event for active participants & chase equation
    const runsNeeded =
      finalSnapshot.target !== null ? Math.max(0, finalSnapshot.target - finalSnapshot.runs) : null;
    const remainingBalls = Math.max(0, 120 - finalSnapshot.legalBalls);
    const reqRunRate =
      runsNeeded !== null ? computeRequiredRunRate(runsNeeded, remainingBalls) : null;

    await enqueueOutboxEvent(tx, {
      eventKey: `match_state:${options.matchId}:${nextSeq}`,
      destination: "realtime",
      matchId: options.matchId,
      cycleId: activeCycleUuid,
      sourceSeq: nextSeqBigInt,
      kind: "match_state",
      payload: {
        type: "match_state",
        matchId: options.matchId,
        cycleId: activeCycleNo,
        seq: nextSeq,
        innings: finalSnapshot.innings,
        over: finalSnapshot.over,
        battingTeam: roster.teams[finalSnapshot.battingTeamId]?.name ?? "India",
        bowlingTeam: roster.teams[finalSnapshot.bowlingTeamId]?.name ?? "Australia",
        striker: resolveName(roster, finalSnapshot.strikerId),
        nonStriker: resolveName(roster, finalSnapshot.nonStrikerId),
        bowler: resolveName(roster, finalSnapshot.bowlerId),
        freeHit: finalSnapshot.freeHit,
        target: finalSnapshot.target,
        requiredRunRate: reqRunRate,
        score: {
          runs: finalSnapshot.runs,
          wickets: finalSnapshot.wickets,
          legalBalls: finalSnapshot.legalBalls,
          overs: `${Math.floor(finalSnapshot.legalBalls / 6)}.${finalSnapshot.legalBalls % 6}`,
          runRate:
            finalSnapshot.legalBalls > 0
              ? Math.round(
                  ((finalSnapshot.runs * 6) / finalSnapshot.legalBalls + Number.EPSILON) * 100,
                ) / 100
              : null,
        },
        predictionWindow: nextWindow,
        updatedAt: occurredAt.toISOString(),
      },
    });

    if (options.adminActorId) {
      await tx.adminAuditLog.create({
        data: {
          actor_id: options.adminActorId,
          action: "match.simulate_step",
          target: options.matchId,
          request_id: options.requestId ?? "admin-simulate",
          detail: {
            seq: nextSeq,
            cycleId: cycle.cycle_no,
            innings: d.innings,
            over: d.over,
            runs: d.runs,
          },
        },
      });
    }

    return {
      committed: true,
      ball: ballDto,
      cycleId: cycle.cycle_no,
      seq: nextSeq,
      overCompleted: applied.overCompleted,
      inningsCompleted: applied.inningsCompleted,
      matchCompleted: applied.matchCompleted,
      newCycleNo,
      transactionDurationMs: Date.now() - txStart,
      committedAt: occurredAt,
    };
  });
}
