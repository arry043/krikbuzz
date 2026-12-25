import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Query,
} from "@nestjs/common";
import type { LeaderboardResponse } from "@krikbuzz/contracts";

import { Public } from "../auth/decorators/public.decorator";
import { LeaderboardService } from "./leaderboard.service";

@Controller("matches/:id/leaderboard")
export class LeaderboardController {
  constructor(
    @Inject(LeaderboardService) private readonly leaderboardService: LeaderboardService,
  ) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getLeaderboard(
    @Param("id") matchId: string,
    @Query("scope") scope?: string | string[],
    @Query("cycleId") cycleId?: string | string[],
  ): Promise<LeaderboardResponse> {
    return this.leaderboardService.getLeaderboard(matchId, scope, cycleId);
  }
}
