import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { Response } from "express";

import { AiBudgetService, AskIntentExtractor } from "@krikbuzz/ai";
import type { AskQuestionRequest, AskQuestionResponse } from "@krikbuzz/contracts";
import { ERROR_CODES } from "@krikbuzz/contracts";
import { executeGroundedAskQuery, listMyAskHistory, recordAskHistory } from "@krikbuzz/database";

import { AppApiException } from "../../../common/exceptions/api.exception";
import { DatabaseService } from "../../database/database.service";
import { AskRateLimitService } from "./ask-rate-limit.service";

@Injectable()
export class AskService {
  private readonly intentExtractor: AskIntentExtractor;

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AskRateLimitService) private readonly rateLimit: AskRateLimitService,
  ) {
    const budget = new AiBudgetService(this.rateLimit.getRedisClient());
    this.intentExtractor = new AskIntentExtractor(budget);
  }

  async askQuestion(
    matchId: string,
    body: AskQuestionRequest,
    actor: { userId?: string; ip: string },
    response?: Response,
  ): Promise<AskQuestionResponse> {
    const actorKey = actor.userId ? `u:${actor.userId}` : `ip:${actor.ip}`;
    await this.rateLimit.consumeOrThrow(matchId, actorKey, response);

    const extracted = await this.intentExtractor.extract(body.question, body.cycleId);
    const result = await executeGroundedAskQuery(this.db.prisma, {
      matchId,
      question: body.question,
      intent: extracted.intent,
      scope: extracted.scope,
      parameters: extracted.parameters,
      language: extracted.language,
      asOfSeq: body.asOfSeq,
    });

    if (!result) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }

    if (actor.userId) {
      await recordAskHistory(this.db.prisma, {
        userId: actor.userId,
        cycleUuid: result.evidence.cycleUuid,
        asOfSeq: result.evidence.sourceSeq,
        intent: result.intent,
        evidence: result.evidence,
      }).catch(() => {});
    }

    if (response) {
      response.setHeader("X-Ask-Status", result.status);
      response.setHeader("X-Ask-Intent", result.intent);
      response.setHeader("X-Ask-Source-Seq", String(result.evidence.sourceSeq));
      response.setHeader("X-Ask-Cycle-Id", String(result.evidence.cycleId));
      response.setHeader("X-Ask-As-Of", result.evidence.asOf);
      response.setHeader("X-Ask-Function", result.evidence.fn);
    }

    return { answer: result.answer };
  }

  async getMyHistory(matchId: string, userId: string) {
    return {
      items: await listMyAskHistory(this.db.prisma, { matchId, userId, limit: 20 }),
    };
  }
}
