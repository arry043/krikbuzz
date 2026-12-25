import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  ERROR_CODES,
  MatchIdSchema,
  type MyPredictionsResponse,
  type Prediction,
  type PredictionDistributionResponse,
  type SubmitPredictionRequest,
} from "@krikbuzz/contracts";
import {
  getMyPredictions,
  getMyPredictionStats,
  getPredictionDistribution,
  PredictionDomainError,
  submitPredictionAtomic,
  type PersonalPredictionStats,
} from "@krikbuzz/database";

import { AppApiException } from "../../common/exceptions/api.exception";
import { DatabaseService } from "../database/database.service";

function parseOptionalInt(raw: unknown, name: string): number | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw.trim())) {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_QUERY,
      `Query parameter '${name}' must be a positive integer.`,
    );
  }
  const num = Number(raw.trim());
  if (!Number.isSafeInteger(num)) {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_QUERY,
      `Query parameter '${name}' is out of range.`,
    );
  }
  return num;
}

@Injectable()
export class PredictionsService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  private validateMatchId(raw: string): string {
    const parsed = MatchIdSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Invalid match identifier.",
      );
    }
    return parsed.data;
  }

  async submitPrediction(
    rawMatchId: string,
    userId: string,
    body: SubmitPredictionRequest,
  ): Promise<Prediction> {
    const matchId = this.validateMatchId(rawMatchId);
    try {
      return await submitPredictionAtomic(this.db.prisma, {
        matchId,
        userId,
        innings: body.innings,
        over: body.over,
        bucket: body.bucket,
        cycleIdGuard: body.cycleId,
      });
    } catch (err) {
      if (err instanceof PredictionDomainError) {
        throw new AppApiException(err.statusCode, err.code as never, err.message);
      }
      throw err;
    }
  }

  async getMyPredictions(
    rawMatchId: string,
    userId: string,
    query: {
      cycleId?: unknown;
      innings?: unknown;
      status?: unknown;
      cursor?: unknown;
      limit?: unknown;
    },
  ): Promise<MyPredictionsResponse> {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalInt(query.cycleId, "cycleId");
    const innings = parseOptionalInt(query.innings, "innings");
    if (innings !== undefined && innings !== 1 && innings !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'innings' must be 1 or 2.",
      );
    }
    let status: "pending" | "settled" | "void" | undefined;
    if (query.status !== undefined) {
      if (query.status !== "pending" && query.status !== "settled" && query.status !== "void") {
        throw new AppApiException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.INVALID_QUERY,
          "Invalid prediction status filter.",
        );
      }
      status = query.status;
    }
    const limit = parseOptionalInt(query.limit, "limit");
    let cursorCreatedAt: string | undefined;
    if (query.cursor !== undefined) {
      if (typeof query.cursor !== "string" || Number.isNaN(Date.parse(query.cursor))) {
        throw new AppApiException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.INVALID_CURSOR,
          "Invalid cursor timestamp.",
        );
      }
      cursorCreatedAt = query.cursor;
    }

    const res = await getMyPredictions(this.db.prisma, {
      matchId,
      userId,
      cycleId,
      innings: innings as 1 | 2 | undefined,
      status,
      cursorCreatedAt,
      limit,
    });
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }
    return res;
  }

  async getMyStats(rawMatchId: string, userId: string): Promise<PersonalPredictionStats> {
    const matchId = this.validateMatchId(rawMatchId);
    const stats = await getMyPredictionStats(this.db.prisma, matchId, userId);
    if (!stats) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }
    return stats;
  }

  async getDistribution(
    rawMatchId: string,
    userId: string | undefined,
    query: { cycleId?: unknown; innings?: unknown; over?: unknown },
  ): Promise<PredictionDistributionResponse> {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalInt(query.cycleId, "cycleId");
    const innings = parseOptionalInt(query.innings, "innings");
    const over = parseOptionalInt(query.over, "over");
    if (innings !== undefined && innings !== 1 && innings !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'innings' must be 1 or 2.",
      );
    }
    if (over !== undefined && (over < 1 || over > 20)) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'over' must be between 1 and 20.",
      );
    }

    const res = await getPredictionDistribution(this.db.prisma, {
      matchId,
      userId,
      cycleId,
      innings: innings as 1 | 2 | undefined,
      over,
    });
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }
    if (!res.allowed) {
      throw new AppApiException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN,
        "Submit your prediction or wait for the over to lock to view crowd distribution.",
      );
    }
    return res.data;
  }
}
