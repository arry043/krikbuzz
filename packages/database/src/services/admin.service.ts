import { Prisma } from "@prisma/client";
import { getSharedPrismaClient } from "../client";
import { toSafeNumber } from "../utilities/bigint";
import { commitNextDelivery } from "./delivery-writer";

export interface AdminModerationReportItem {
  id: string;
  matchId: string;
  decision: string;
  category: string;
  requestId: string;
  createdAt: string;
  reportedUser: {
    id: string;
    name: string;
    email: string;
    restrictedUntil: string | null;
  };
  message: {
    id: string;
    text: string;
    removedAt: string | null;
  } | null;
}

export async function listAdminModerationReports(
  status?: string,
  limit = 50,
): Promise<AdminModerationReportItem[]> {
  const prisma = getSharedPrismaClient();
  const decisions = status ? [status] : ["reported", "resolved", "dismissed"];
  const rows = await prisma.moderationLog.findMany({
    where: {
      decision: { in: decisions },
    },
    orderBy: { created_at: "desc" },
    take: Math.min(100, Math.max(1, limit)),
    include: {
      ref_user_id: {
        select: { id: true, name: true, email: true, restricted_until: true },
      },
      ref_message_id: {
        select: { id: true, text: true, removed_at: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    matchId: row.match_id,
    decision: row.decision,
    category: row.category,
    requestId: row.request_id,
    createdAt: row.created_at.toISOString(),
    reportedUser: {
      id: row.ref_user_id.id,
      name: row.ref_user_id.name,
      email: row.ref_user_id.email,
      restrictedUntil: row.ref_user_id.restricted_until?.toISOString() ?? null,
    },
    message: row.ref_message_id
      ? {
          id: row.ref_message_id.id,
          text: row.ref_message_id.text,
          removedAt: row.ref_message_id.removed_at?.toISOString() ?? null,
        }
      : null,
  }));
}

export async function resolveAdminModerationReport(params: {
  reportId: string;
  actorId: string;
  action: "resolve" | "dismiss" | "remove_message";
  reason: string;
  requestId: string;
}): Promise<{ id: string; decision: string }> {
  const prisma = getSharedPrismaClient();
  return prisma.$transaction(async (tx) => {
    const report = await tx.moderationLog.findUnique({
      where: { id: params.reportId },
      select: { id: true, decision: true, message_id: true, match_id: true, user_id: true },
    });

    if (!report) {
      throw new Error("REPORT_NOT_FOUND");
    }
    if (report.decision === "resolved" || report.decision === "dismissed") {
      throw new Error("REPORT_ALREADY_RESOLVED");
    }

    const nextDecision = params.action === "dismiss" ? "dismissed" : "resolved";

    await tx.moderationLog.update({
      where: { id: report.id },
      data: { decision: nextDecision },
    });

    if (params.action === "remove_message" && report.message_id) {
      await tx.chatMessage.updateMany({
        where: { id: report.message_id, removed_at: null },
        data: { removed_at: new Date() },
      });
    }

    await tx.adminAuditLog.create({
      data: {
        actor_id: params.actorId,
        action: `moderation_${params.action}`,
        target: report.id,
        request_id: params.requestId,
        detail: {
          matchId: report.match_id,
          messageId: report.message_id,
          reportedUserId: report.user_id,
          reason: params.reason,
          decision: nextDecision,
        } as Prisma.InputJsonValue,
      },
    });

    return { id: report.id, decision: nextDecision };
  });
}

export async function setAdminPostingRestriction(params: {
  targetUserId: string;
  actorId: string;
  durationMinutes: number | null;
  reason: string;
  requestId: string;
}): Promise<{ userId: string; restrictedUntil: string | null }> {
  const prisma = getSharedPrismaClient();
  const until =
    params.durationMinutes !== null && params.durationMinutes > 0
      ? new Date(Date.now() + params.durationMinutes * 60_000)
      : null;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: params.targetUserId },
      data: { restricted_until: until },
      select: { id: true, restricted_until: true },
    });

    await tx.adminAuditLog.create({
      data: {
        actor_id: params.actorId,
        action: until ? "restrict_user_chat" : "revoke_user_chat_restriction",
        target: params.targetUserId,
        request_id: params.requestId,
        detail: {
          durationMinutes: params.durationMinutes,
          restrictedUntil: until?.toISOString() ?? null,
          reason: params.reason,
        } as Prisma.InputJsonValue,
      },
    });

    return {
      userId: updated.id,
      restrictedUntil: updated.restricted_until?.toISOString() ?? null,
    };
  });
}

export async function listAdminAccounts(query?: string, limit = 50) {
  const prisma = getSharedPrismaClient();
  const trimmed = query?.trim();
  const users = await prisma.user.findMany({
    where: trimmed
      ? {
          OR: [
            { email: { contains: trimmed, mode: "insensitive" } },
            { name: { contains: trimmed, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { created_at: "desc" },
    take: Math.min(100, Math.max(1, limit)),
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      restricted_until: true,
      created_at: true,
      _count: {
        select: {
          via_Prediction_user_id: true,
          via_ChatMessage_user_id: true,
        },
      },
    },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    restrictedUntil: u.restricted_until?.toISOString() ?? null,
    createdAt: u.created_at.toISOString(),
    predictionCount: u._count.via_Prediction_user_id,
    chatCount: u._count.via_ChatMessage_user_id,
  }));
}

export async function inspectAdminMatch(matchId: string) {
  const prisma = getSharedPrismaClient();
  const state = await prisma.matchState.findUnique({
    where: { match_id: matchId },
    include: {
      ref_match_id: true,
      ref_cycle_id: true,
    },
  });
  if (!state) return null;

  const [pendingOutbox, recentBalls] = await Promise.all([
    prisma.outboxEvent.count({
      where: { match_id: matchId, published_at: null },
    }),
    prisma.ball.findMany({
      where: { match_id: matchId, cycle_id: state.cycle_id },
      orderBy: { seq: "desc" },
      take: 10,
      select: {
        seq: true,
        innings: true,
        over_no: true,
        delivery_in_over: true,
        bat_runs: true,
        extras: true,
        extra_type: true,
        is_legal: true,
        dismissal: true,
        occurred_at: true,
      },
    }),
  ]);

  return {
    matchId,
    title: state.ref_match_id.title,
    status: state.ref_match_id.status,
    cycleId: state.ref_cycle_id.cycle_no,
    lastSeq: toSafeNumber(state.last_seq, "state.last_seq"),
    nextDueAt: state.next_due_at.toISOString(),
    window: state.window,
    pendingOutboxCount: pendingOutbox,
    recentDeliveries: recentBalls.map((b) => ({
      seq: toSafeNumber(b.seq, "ball.seq"),
      innings: b.innings,
      over: b.over_no,
      deliveryInOver: b.delivery_in_over,
      runs: b.bat_runs + b.extras,
      extraType: b.extra_type,
      isLegal: b.is_legal,
      isWicket: Boolean(b.dismissal),
      occurredAt: b.occurred_at.toISOString(),
    })),
  };
}

export async function executeAuditedSimulatorStep(params: {
  matchId: string;
  commandId: string;
  expectedCycleId?: number;
  expectedSeq?: number;
  reason: string;
  actorId: string;
  requestId: string;
}) {
  const prisma = getSharedPrismaClient();

  // Idempotent command check
  const existing = await prisma.adminAuditLog.findFirst({
    where: {
      action: "simulator_step",
      target: params.matchId,
      detail: {
        path: ["commandId"],
        equals: params.commandId,
      },
    },
    orderBy: { created_at: "desc" },
  });

  if (existing) {
    return {
      status: "COMPLETED" as const,
      idempotentReplay: true,
      detail: existing.detail,
    };
  }

  const currentState = await prisma.matchState.findUnique({
    where: { match_id: params.matchId },
    include: { ref_cycle_id: { select: { cycle_no: true } } },
  });

  if (!currentState) {
    throw new Error("MATCH_NOT_FOUND");
  }

  const currentSeq = toSafeNumber(currentState.last_seq, "state.last_seq");
  const currentCycle = currentState.ref_cycle_id.cycle_no;

  if (params.expectedCycleId !== undefined && params.expectedCycleId !== currentCycle) {
    throw new Error(`STALE_EXPECTED_CYCLE:${currentCycle}`);
  }
  if (params.expectedSeq !== undefined && params.expectedSeq !== currentSeq) {
    throw new Error(`STALE_EXPECTED_SEQ:${currentSeq}`);
  }

  const committed = await commitNextDelivery(prisma, {
    matchId: params.matchId,
    trigger: "admin",
    engineMode: "full_t20",
    intervalMs: 2500,
    adminActorId: params.actorId,
    requestId: params.requestId,
  });

  if (!committed.committed) {
    throw new Error("STEP_NOT_COMMITTED");
  }

  const auditDetail = {
    commandId: params.commandId,
    matchId: params.matchId,
    cycleId: committed.ball.cycleId,
    previousSeq: currentSeq,
    resultingSeq: committed.ball.seq,
    reason: params.reason,
    status: "COMPLETED",
  };

  await prisma.adminAuditLog.create({
    data: {
      actor_id: params.actorId,
      action: "simulator_step",
      target: params.matchId,
      request_id: params.requestId,
      detail: auditDetail as Prisma.InputJsonValue,
    },
  });

  return {
    status: "COMPLETED" as const,
    idempotentReplay: false,
    ball: committed.ball,
    detail: auditDetail,
  };
}

export async function listAdminAuditLogs(limit = 40) {
  const prisma = getSharedPrismaClient();
  const rows = await prisma.adminAuditLog.findMany({
    orderBy: { created_at: "desc" },
    take: Math.min(100, Math.max(1, limit)),
    include: {
      ref_actor_id: { select: { name: true, email: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    target: r.target,
    requestId: r.request_id,
    detail: r.detail,
    actorName: r.ref_actor_id.name,
    actorEmail: r.ref_actor_id.email,
    createdAt: r.created_at.toISOString(),
  }));
}
