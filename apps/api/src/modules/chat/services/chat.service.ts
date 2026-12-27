import crypto from "node:crypto";
import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { Response } from "express";

import { AiBudgetService, ModerationService, ModerationUnavailableError } from "@krikbuzz/ai";
import type {
  ChatHistoryResponse,
  ChatMessage,
  ErrorCode,
  PostChatRequest,
  ReportChatMessageRequest,
  ReportChatMessageResponse,
} from "@krikbuzz/contracts";
import {
  ChatDomainError,
  createApprovedChatMessage,
  listChatMessages,
  recordModerationOutcomeLog,
  removeChatMessageAdmin,
  reportChatMessage,
} from "@krikbuzz/database";

import type { ApiEnv } from "@krikbuzz/config";

import { AppApiException } from "../../../common/exceptions/api.exception";
import { API_ENV_TOKEN } from "../../../config/app-config.tokens";
import { DatabaseService } from "../../database/database.service";
import { ChatRateLimitService } from "./chat-rate-limit.service";

@Injectable()
export class ChatService {
  private readonly moderation: ModerationService;

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(ChatRateLimitService) private readonly rateLimit: ChatRateLimitService,
    @Inject(API_ENV_TOKEN) env: ApiEnv,
  ) {
    this.moderation = new ModerationService({
      budget: new AiBudgetService(rateLimit.getRedisClient()),
      allowLocalRulesFallback: env.MODERATION_ALLOW_LOCAL_RULES,
    });
  }

  async postMessage(
    matchId: string,
    userId: string,
    body: PostChatRequest,
    response?: Response,
  ): Promise<ChatMessage> {
    const requestId = crypto.randomUUID();

    const userRecord = await this.db.prisma.user.findUnique({
      where: { id: userId },
      select: { restricted_until: true },
    });
    if (userRecord?.restricted_until && userRecord.restricted_until.getTime() > Date.now()) {
      throw new AppApiException(
        HttpStatus.FORBIDDEN,
        "CHAT_RESTRICTED",
        `Your account is restricted from posting chat messages until ${userRecord.restricted_until.toISOString()}.`,
      );
    }

    await this.rateLimit.consumeOrThrow(matchId, userId, response);

    let decision;
    try {
      decision = await this.moderation.moderateMessage(body.text);
    } catch (err) {
      await recordModerationOutcomeLog(this.db.prisma, {
        matchId,
        userId,
        decision: "error",
        category: "provider_unavailable",
        requestId,
      }).catch(() => {});

      if (err instanceof ModerationUnavailableError) {
        throw new AppApiException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "MODERATION_UNAVAILABLE",
          err.message,
        );
      }
      throw new AppApiException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "MODERATION_UNAVAILABLE",
        "Moderation service failed.",
      );
    }

    if (!decision.allowed) {
      await recordModerationOutcomeLog(this.db.prisma, {
        matchId,
        userId,
        decision: "rejected",
        category: decision.category,
        requestId,
      }).catch(() => {});

      throw new AppApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        "MESSAGE_BLOCKED",
        decision.reason || "Message violates community guidelines.",
        { category: decision.category },
      );
    }

    try {
      return await createApprovedChatMessage(this.db.prisma, {
        matchId,
        userId,
        text: body.text,
        category: decision.category,
        requestId,
      });
    } catch (err) {
      if (err instanceof ChatDomainError) {
        if (err.code === "MESSAGE_BLOCKED")
          await recordModerationOutcomeLog(this.db.prisma, {
            matchId,
            userId,
            decision: "rejected",
            category: "spam",
            requestId,
          });
        throw new AppApiException(err.statusCode, err.code as ErrorCode, err.message);
      }
      throw err;
    }
  }

  async getHistory(matchId: string, before?: string, limit?: number): Promise<ChatHistoryResponse> {
    const res = await listChatMessages(this.db.prisma, { matchId, before, limit });
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        "MATCH_NOT_FOUND",
        `Match '${matchId}' not found.`,
      );
    }
    return res;
  }

  async reportMessage(
    matchId: string,
    messageId: string,
    reporterUserId: string,
    body: ReportChatMessageRequest,
  ): Promise<ReportChatMessageResponse> {
    try {
      return await reportChatMessage(this.db.prisma, {
        matchId,
        messageId,
        reporterUserId,
        reason: body.reason,
        requestId: crypto.randomUUID(),
      });
    } catch (err) {
      if (err instanceof ChatDomainError) {
        throw new AppApiException(err.statusCode, err.code as ErrorCode, err.message);
      }
      throw err;
    }
  }

  async removeMessageAdmin(
    matchId: string,
    messageId: string,
    adminUserId: string,
    reason: string,
  ): Promise<{ removed: boolean; messageId: string }> {
    try {
      return await removeChatMessageAdmin(this.db.prisma, {
        matchId,
        messageId,
        adminUserId,
        reason,
        requestId: crypto.randomUUID(),
      });
    } catch (err) {
      if (err instanceof ChatDomainError) {
        throw new AppApiException(err.statusCode, err.code as ErrorCode, err.message);
      }
      throw err;
    }
  }
}
