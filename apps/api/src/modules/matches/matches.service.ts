import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type {
  Ball,
  MatchesListResponse,
  MatchStatisticsResponse,
  MatchSummary,
  PartnershipsResponse,
  ScorecardResponse,
} from "@krikbuzz/contracts";
import { ERROR_CODES, MatchIdSchema } from "@krikbuzz/contracts";
import {
  commitNextDelivery,
  findBallsInRange,
  findMatchById,
  getHistoricalSnapshotAtSeq,
  getMatchCommentary,
  getMatchCycles,
  getMatchInsights,
  getMatchPartnerships,
  getMatchScorecard,
  getMatchStatistics,
  getMatchSummaries,
  getMatchSummary,
  getInningsSummary as queryInningsSummary,
  listReplayAttempts,
  toSafeNumber,
  type CommentaryFilter,
} from "@krikbuzz/database";

import { AppApiException } from "../../common/exceptions/api.exception";
import type { AuthUserContext } from "../auth/types/auth.types";
import { DatabaseService } from "../database/database.service";

export function parseStrictSinceCursor(raw: unknown): number {
  if (raw === undefined) {
    return 0;
  }
  if (Array.isArray(raw) || typeof raw !== "string") {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_CURSOR,
      "Query parameter 'since' must be a single nonnegative safe integer.",
    );
  }
  const trimmed = raw.trim();
  if (!/^(0|[1-9]\d*)$/.test(trimmed)) {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_CURSOR,
      "Query parameter 'since' must be a nonnegative decimal integer.",
    );
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_CURSOR,
      "Query parameter 'since' exceeds safe integer bounds.",
    );
  }
  return parsed;
}

export function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined) return undefined;
  if (Array.isArray(raw) || typeof raw !== "string" || !/^[1-9]\d*$/.test(raw.trim())) {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_QUERY,
      `Query parameter '${fieldName}' must be a positive integer.`,
    );
  }
  const num = Number(raw.trim());
  if (!Number.isSafeInteger(num)) {
    throw new AppApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.INVALID_QUERY,
      `Query parameter '${fieldName}' exceeds safe integer bounds.`,
    );
  }
  return num;
}

@Injectable()
export class MatchesService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  private validateMatchId(matchId: string): string {
    const parsed = MatchIdSchema.safeParse(matchId);
    if (!parsed.success) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Invalid match identifier.",
      );
    }
    return parsed.data;
  }

  async listMatches(): Promise<MatchesListResponse> {
    const matches = await getMatchSummaries(this.db.prisma);
    return { matches };
  }

  async getMatch(rawMatchId: string): Promise<MatchSummary> {
    const matchId = this.validateMatchId(rawMatchId);
    const match = await getMatchSummary(this.db.prisma, matchId);
    if (!match) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }
    return match;
  }

  async getBallsSince(rawMatchId: string, rawSince: unknown): Promise<{ balls: Ball[] }> {
    const matchId = this.validateMatchId(rawMatchId);
    const since = parseStrictSinceCursor(rawSince);

    const state = await this.db.prisma.matchState.findUnique({
      where: { match_id: matchId },
      select: { last_seq: true },
    });

    if (!state) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }

    const watermark = state.last_seq;
    const sinceBigInt = BigInt(since);

    if (sinceBigInt > watermark) {
      throw new AppApiException(
        HttpStatus.CONFLICT,
        ERROR_CODES.CURSOR_AHEAD,
        "Cursor is ahead of the latest committed match sequence.",
        { lastSeq: toSafeNumber(watermark, "lastSeq") },
      );
    }

    if (sinceBigInt === watermark) {
      return { balls: [] };
    }

    const balls = await findBallsInRange(this.db.prisma, {
      matchId,
      sinceSeq: sinceBigInt,
      highWatermark: watermark,
    });

    return { balls };
  }

  async getScorecard(rawMatchId: string, rawCycleId?: unknown): Promise<ScorecardResponse> {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(rawCycleId, "cycleId");
    const scorecard = await getMatchScorecard(this.db.prisma, matchId, cycleId);
    if (!scorecard) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Scorecard for match '${matchId}' was not found.`,
      );
    }
    return scorecard;
  }

  async getPartnerships(
    rawMatchId: string,
    rawCycleId?: unknown,
    rawInnings?: unknown,
  ): Promise<PartnershipsResponse> {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(rawCycleId, "cycleId");
    const inningsNum = parseOptionalPositiveInt(rawInnings, "innings");
    if (inningsNum !== undefined && inningsNum !== 1 && inningsNum !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'innings' must be 1 or 2.",
      );
    }
    const res = await getMatchPartnerships(
      this.db.prisma,
      matchId,
      cycleId,
      inningsNum as 1 | 2 | undefined,
    );
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Partnerships for match '${matchId}' were not found.`,
      );
    }
    return res;
  }

  async getStatistics(rawMatchId: string, rawCycleId?: unknown): Promise<MatchStatisticsResponse> {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(rawCycleId, "cycleId");
    const stats = await getMatchStatistics(this.db.prisma, matchId, cycleId);
    if (!stats) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Statistics for match '${matchId}' were not found.`,
      );
    }
    return stats;
  }

  async getCycles(rawMatchId: string, rawLimit?: unknown) {
    const matchId = this.validateMatchId(rawMatchId);
    const limit = parseOptionalPositiveInt(rawLimit, "limit") ?? 20;
    const res = await getMatchCycles(this.db.prisma, matchId, limit);
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Cycles for match '${matchId}' were not found.`,
      );
    }
    return res;
  }

  async getCommentary(
    rawMatchId: string,
    query: {
      cycleId?: unknown;
      innings?: unknown;
      filter?: unknown;
      cursor?: unknown;
      limit?: unknown;
    },
  ) {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(query.cycleId, "cycleId");
    const innings = parseOptionalPositiveInt(query.innings, "innings");
    if (innings !== undefined && innings !== 1 && innings !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'innings' must be 1 or 2.",
      );
    }
    const cursorSeq = parseOptionalPositiveInt(query.cursor, "cursor");
    const limit = parseOptionalPositiveInt(query.limit, "limit") ?? 40;

    const allowedFilters = new Set<CommentaryFilter>([
      "all",
      "wickets",
      "boundaries",
      "sixes",
      "fours",
      "extras",
    ]);
    let filter: CommentaryFilter = "all";
    if (query.filter !== undefined) {
      if (
        typeof query.filter !== "string" ||
        !allowedFilters.has(query.filter as CommentaryFilter)
      ) {
        throw new AppApiException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.INVALID_QUERY,
          "Invalid commentary filter.",
        );
      }
      filter = query.filter as CommentaryFilter;
    }

    const res = await getMatchCommentary(this.db.prisma, {
      matchId,
      cycleId,
      innings: innings as 1 | 2 | undefined,
      filter,
      cursorSeq,
      limit,
    });
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Commentary for match '${matchId}' was not found.`,
      );
    }
    return res;
  }

  async getInningsSummary(rawMatchId: string, rawInnings: string, rawCycleId?: unknown) {
    const matchId = this.validateMatchId(rawMatchId);
    const inningsNum = parseOptionalPositiveInt(rawInnings, "innings");
    if (inningsNum !== 1 && inningsNum !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Path parameter 'innings' must be 1 or 2.",
      );
    }
    const cycleId = parseOptionalPositiveInt(rawCycleId, "cycleId");
    const summary = await queryInningsSummary(this.db.prisma, {
      matchId,
      cycleId,
      innings: inningsNum,
    });
    if (!summary) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESOURCE_NOT_FOUND,
        `Innings ${inningsNum} summary for match '${matchId}' was not found.`,
      );
    }
    return summary;
  }

  async getInningsHighlights(rawMatchId: string, rawInnings: string, rawCycleId?: unknown) {
    const summary = await this.getInningsSummary(rawMatchId, rawInnings, rawCycleId);
    return {
      cycleId: summary.cycleId,
      innings: summary.innings,
      highlights: summary.highlights,
    };
  }

  async getHistory(
    rawMatchId: string,
    opts: { cycleId?: unknown; innings?: unknown; limit?: unknown },
  ) {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(opts.cycleId, "cycleId");
    const inningsRaw = parseOptionalPositiveInt(opts.innings, "innings");
    if (inningsRaw !== undefined && inningsRaw !== 1 && inningsRaw !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'innings' must be 1 or 2.",
      );
    }
    const limit = parseOptionalPositiveInt(opts.limit, "limit");
    const history = await listReplayAttempts(matchId, {
      cycleId,
      innings: inningsRaw === 1 || inningsRaw === 2 ? inningsRaw : undefined,
      limit,
    });
    if (!history) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `History for match '${matchId}' was not found.`,
      );
    }
    return history;
  }

  async getHistoricalSnapshot(rawMatchId: string, rawCycleId: unknown, rawSeq: unknown) {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(rawCycleId, "cycleId");
    const seq = parseOptionalPositiveInt(rawSeq, "seq");
    if (!cycleId || !seq) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameters 'cycleId' and 'seq' are required positive integers.",
      );
    }
    const snap = await getHistoricalSnapshotAtSeq(matchId, cycleId, seq);
    if (!snap) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESOURCE_NOT_FOUND,
        `Historical snapshot for match '${matchId}', cycle ${cycleId}, seq ${seq} was not found.`,
      );
    }
    return snap;
  }

  async getInsights(
    rawMatchId: string,
    opts: { cycleId?: unknown; innings?: unknown; seq?: unknown },
  ) {
    const matchId = this.validateMatchId(rawMatchId);
    const cycleId = parseOptionalPositiveInt(opts.cycleId, "cycleId");
    const inningsRaw = parseOptionalPositiveInt(opts.innings, "innings");
    if (inningsRaw !== undefined && inningsRaw !== 1 && inningsRaw !== 2) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'innings' must be 1 or 2.",
      );
    }
    const seq = parseOptionalPositiveInt(opts.seq, "seq");
    const insights = await getMatchInsights(matchId, {
      cycleId,
      innings: inningsRaw === 1 || inningsRaw === 2 ? inningsRaw : undefined,
      asOfSeq: seq,
    });
    if (!insights) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Insights for match '${matchId}' were not found.`,
      );
    }
    return insights;
  }

  async simulateStep(
    rawMatchId: string,
    adminUser: AuthUserContext,
    requestId?: string,
  ): Promise<Ball> {
    const matchId = this.validateMatchId(rawMatchId);
    const match = await findMatchById(this.db.prisma, matchId);
    if (!match) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
      );
    }

    const res = await commitNextDelivery(this.db.prisma, {
      matchId,
      trigger: "admin",
      engineMode: "full_t20",
      intervalMs: 2500,
      adminActorId: adminUser.id,
      requestId,
    });

    if (!res.committed) {
      throw new AppApiException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        ERROR_CODES.INTERNAL_ERROR,
        "Simulation command did not commit.",
      );
    }

    return res.ball;
  }
}
