import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  ERROR_CODES,
  LeaderboardScopeSchema,
  MatchIdSchema,
  type LeaderboardResponse,
} from "@krikbuzz/contracts";
import { getMatchLeaderboard } from "@krikbuzz/database";

import { AppApiException } from "../../common/exceptions/api.exception";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class LeaderboardService {
  private readonly cache = new Map<string, { expiresAt: number; data: LeaderboardResponse }>();

  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async getLeaderboard(
    rawMatchId: string,
    rawScope?: unknown,
    rawCycleId?: unknown,
  ): Promise<LeaderboardResponse> {
    const parsedMatch = MatchIdSchema.safeParse(rawMatchId);
    if (!parsedMatch.success) {
      throw new AppApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.INVALID_QUERY,
        "Invalid match identifier.",
      );
    }
    const matchId = parsedMatch.data;

    let scope: "cycle" | "all" = "cycle";
    if (rawScope !== undefined) {
      const parsedScope = LeaderboardScopeSchema.safeParse(rawScope);
      if (!parsedScope.success) {
        throw new AppApiException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.INVALID_QUERY,
          "Query parameter 'scope' must be 'cycle' or 'all'.",
        );
      }
      scope = parsedScope.data;
    }

    let cycleId: number | undefined;
    if (rawCycleId !== undefined) {
      if (typeof rawCycleId !== "string" || !/^[1-9]\d*$/.test(rawCycleId.trim())) {
        throw new AppApiException(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.INVALID_QUERY,
          "Query parameter 'cycleId' must be a positive integer.",
        );
      }
      cycleId = Number(rawCycleId.trim());
    }

    const cacheKey = `${matchId}:${scope}:${cycleId ?? "current"}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const res = await getMatchLeaderboard(this.db.prisma, { matchId, scope, cycleId });
    if (!res) {
      throw new AppApiException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.MATCH_NOT_FOUND,
        `Leaderboard for match '${matchId}' was not found.`,
      );
    }

    // Short 400ms coalescing cache prevents query storms on simultaneous WS leaderboard updates
    this.cache.set(cacheKey, { expiresAt: Date.now() + 400, data: res });
    return res;
  }
}
