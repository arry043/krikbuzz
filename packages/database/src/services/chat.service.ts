import type { ChatHistoryResponse, ChatMessage as ChatMessageDto } from "@krikbuzz/contracts";
import type { PrismaClient } from "../client";
import { enqueueOutboxEvent } from "../transactions";

export class ChatDomainError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ChatDomainError";
  }
}

function comparisonText(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export async function createApprovedChatMessage(
  prisma: PrismaClient,
  params: {
    matchId: string;
    userId: string;
    text: string;
    category: string;
    requestId: string;
  },
): Promise<ChatMessageDto> {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: params.matchId },
      select: { id: true },
    });
    if (!match) {
      throw new ChatDomainError(404, "MATCH_NOT_FOUND", `Match '${params.matchId}' not found.`);
    }

    const state = await tx.matchState.findUnique({
      where: { match_id: params.matchId },
      select: { cycle_id: true, last_seq: true },
    });

    const user = await tx.user.findUnique({
      where: { id: params.userId },
      select: { id: true, name: true, avatar: true },
    });
    if (!user) {
      throw new ChatDomainError(401, "INVALID_TOKEN", "Authenticated user not found.");
    }

    // Serialize only this fan's posts across hubs, after remote moderation.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${params.matchId + ":" + params.userId},0))`;
    const recent = await tx.chatMessage.findMany({
      where: {
        user_id: params.userId,
        match_id: params.matchId,
        created_at: { gte: new Date(Date.now() - 10000) },
      },
      select: { text: true },
    });
    if (recent.some((row) => comparisonText(row.text) === comparisonText(params.text)))
      throw new ChatDomainError(
        422,
        "MESSAGE_BLOCKED",
        "Please wait before repeating the same message.",
      );
    const created = await tx.chatMessage.create({
      data: {
        match_id: params.matchId,
        user_id: params.userId,
        text: params.text,
      },
    });

    await tx.moderationLog.create({
      data: {
        match_id: params.matchId,
        user_id: params.userId,
        message_id: created.id,
        decision: "approved",
        category: params.category,
        request_id: params.requestId,
      },
    });

    const dto: ChatMessageDto = {
      id: created.id,
      matchId: created.match_id,
      author: {
        id: created.user_id,
        name: user.name,
        avatar: user.avatar ?? null,
      },
      text: created.text,
      createdAt: created.created_at.toISOString(),
    };

    await enqueueOutboxEvent(tx, {
      eventKey: `chat:${created.id}`,
      destination: "realtime",
      matchId: params.matchId,
      cycleId: state?.cycle_id ?? null,
      sourceSeq: state?.last_seq ?? 0n,
      kind: "chat",
      payload: {
        type: "chat",
        matchId: params.matchId,
        message: dto,
      },
    });

    return dto;
  });
}

export async function recordModerationOutcomeLog(
  prisma: PrismaClient,
  params: {
    matchId: string;
    userId: string;
    messageId?: string | null;
    decision: "rejected" | "error" | "reported";
    category: string;
    requestId: string;
  },
): Promise<void> {
  await prisma.moderationLog.create({
    data: {
      match_id: params.matchId,
      user_id: params.userId,
      message_id: params.messageId ?? null,
      decision: params.decision,
      category: params.category,
      request_id: params.requestId,
    },
  });
}

export async function listChatMessages(
  prisma: PrismaClient,
  params: {
    matchId: string;
    before?: string;
    limit?: number;
  },
): Promise<ChatHistoryResponse | null> {
  const match = await prisma.match.findUnique({
    where: { id: params.matchId },
    select: { id: true },
  });
  if (!match) return null;

  const take = Math.min(Math.max(params.limit ?? 30, 1), 100);
  let cursorDate: Date | undefined;
  let cursorId: string | undefined;
  if (params.before) {
    const pipeIdx = params.before.indexOf("|");
    if (pipeIdx > 0) {
      const parsed = new Date(params.before.slice(0, pipeIdx));
      const maybeId = params.before.slice(pipeIdx + 1);
      if (!Number.isNaN(parsed.getTime()) && maybeId) {
        cursorDate = parsed;
        cursorId = maybeId;
      }
    } else {
      const parsed = new Date(params.before);
      if (!Number.isNaN(parsed.getTime())) {
        cursorDate = parsed;
      } else {
        const refMsg = await prisma.chatMessage.findUnique({
          where: { id: params.before },
          select: { id: true, created_at: true },
        });
        if (refMsg) {
          cursorDate = refMsg.created_at;
          cursorId = refMsg.id;
        }
      }
    }
  }

  const rows = await prisma.chatMessage.findMany({
    where: {
      match_id: params.matchId,
      removed_at: null,
      ...(cursorDate
        ? cursorId
          ? {
              OR: [
                { created_at: { lt: cursorDate } },
                { created_at: cursorDate, id: { lt: cursorId } },
              ],
            }
          : { created_at: { lt: cursorDate } }
        : {}),
    },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: take + 1,
    include: {
      ref_user_id: {
        select: { id: true, name: true, avatar: true },
      },
    },
  });

  const hasMore = rows.length > take;
  const pageRows = (hasMore ? rows.slice(0, take) : rows).reverse();
  const oldest = pageRows[0];

  return {
    messages: pageRows.map((r) => ({
      id: r.id,
      matchId: r.match_id,
      author: {
        id: r.user_id,
        name: r.ref_user_id.name,
        avatar: r.ref_user_id.avatar ?? null,
      },
      text: r.text,
      createdAt: r.created_at.toISOString(),
    })),
    nextCursor: hasMore && oldest ? `${oldest.created_at.toISOString()}|${oldest.id}` : null,
  };
}

export async function reportChatMessage(
  prisma: PrismaClient,
  params: {
    matchId: string;
    messageId: string;
    reporterUserId: string;
    reason: string;
    requestId: string;
  },
): Promise<{ reportId: string }> {
  const msg = await prisma.chatMessage.findFirst({
    where: { id: params.messageId, match_id: params.matchId, removed_at: null },
    select: { id: true },
  });
  if (!msg) {
    throw new ChatDomainError(404, "RESOURCE_NOT_FOUND", "Chat message not found.");
  }

  const log = await prisma.moderationLog.create({
    data: {
      match_id: params.matchId,
      user_id: params.reporterUserId,
      message_id: msg.id,
      decision: "reported",
      category: params.reason.slice(0, 64),
      request_id: params.requestId,
    },
  });

  return { reportId: log.id };
}

export async function removeChatMessageAdmin(
  prisma: PrismaClient,
  params: {
    matchId: string;
    messageId: string;
    adminUserId: string;
    requestId: string;
    reason?: string;
  },
): Promise<{ removed: boolean; messageId: string }> {
  return prisma.$transaction(async (tx) => {
    const msg = await tx.chatMessage.findFirst({
      where: { id: params.messageId, match_id: params.matchId },
      select: { id: true, removed_at: true },
    });
    if (!msg) {
      throw new ChatDomainError(404, "RESOURCE_NOT_FOUND", "Chat message not found.");
    }

    if (!msg.removed_at) {
      await tx.chatMessage.update({
        where: { id: msg.id },
        data: { removed_at: new Date() },
      });

      const state = await tx.matchState.findUnique({
        where: { match_id: params.matchId },
        select: { cycle_id: true, last_seq: true },
      });

      await tx.adminAuditLog.create({
        data: {
          actor_id: params.adminUserId,
          action: "chat_remove",
          target: msg.id,
          request_id: params.requestId,
          detail: {
            matchId: params.matchId,
            reason: params.reason ?? "Admin moderation removal",
          },
        },
      });

      await enqueueOutboxEvent(tx, {
        eventKey: `chat_removed:${msg.id}`,
        destination: "realtime",
        matchId: params.matchId,
        cycleId: state?.cycle_id ?? null,
        sourceSeq: state?.last_seq ?? 0n,
        kind: "chat_removed",
        payload: {
          type: "chat_removed",
          matchId: params.matchId,
          messageId: msg.id,
        },
      });
    }

    return { removed: true, messageId: msg.id };
  });
}
