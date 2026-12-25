import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  SimulateRequestSchema,
  type Ball,
  type MatchesListResponse,
  type MatchStatisticsResponse,
  type MatchSummary,
  type PartnershipsResponse,
  type ScorecardResponse,
  type SimulateRequest,
} from "@krikbuzz/contracts";

import { RequestId } from "../../common/decorators/request-id.decorator";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import { Roles } from "../auth/decorators/roles.decorator";
import type { AuthUserContext } from "../auth/types/auth.types";
import { MatchesService } from "./matches.service";

@Controller("matches")
export class MatchesController {
  constructor(@Inject(MatchesService) private readonly matchesService: MatchesService) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  listMatches(): Promise<MatchesListResponse> {
    return this.matchesService.listMatches();
  }

  @Public()
  @Get(":id")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getMatch(@Param("id") matchId: string): Promise<MatchSummary> {
    return this.matchesService.getMatch(matchId);
  }

  @Public()
  @Get(":id/balls")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getBalls(
    @Param("id") matchId: string,
    @Query("since") since?: string | string[],
  ): Promise<{ balls: Ball[] }> {
    return this.matchesService.getBallsSince(matchId, since);
  }

  @Public()
  @Get(":id/scorecard")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getScorecard(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
  ): Promise<ScorecardResponse> {
    return this.matchesService.getScorecard(matchId, cycleId);
  }

  @Public()
  @Get(":id/partnerships")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getPartnerships(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
    @Query("innings") innings?: string | string[],
  ): Promise<PartnershipsResponse> {
    return this.matchesService.getPartnerships(matchId, cycleId, innings);
  }

  @Public()
  @Get(":id/statistics")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getStatistics(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
  ): Promise<MatchStatisticsResponse> {
    return this.matchesService.getStatistics(matchId, cycleId);
  }

  @Public()
  @Get(":id/cycles")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getCycles(@Param("id") matchId: string, @Query("limit") limit?: string | string[]) {
    return this.matchesService.getCycles(matchId, limit);
  }

  @Public()
  @Get(":id/history")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getHistory(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
    @Query("innings") innings?: string | string[],
    @Query("limit") limit?: string | string[],
  ) {
    return this.matchesService.getHistory(matchId, { cycleId, innings, limit });
  }

  @Public()
  @Get(":id/snapshot")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getHistoricalSnapshot(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
    @Query("seq") seq?: string | string[],
  ) {
    return this.matchesService.getHistoricalSnapshot(matchId, cycleId, seq);
  }

  @Public()
  @Get(":id/insights")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getInsights(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
    @Query("innings") innings?: string | string[],
    @Query("seq") seq?: string | string[],
  ) {
    return this.matchesService.getInsights(matchId, { cycleId, innings, seq });
  }

  @Public()
  @Get(":id/commentary")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getCommentary(
    @Param("id") matchId: string,
    @Query("cycleId") cycleId?: string | string[],
    @Query("innings") innings?: string | string[],
    @Query("filter") filter?: string | string[],
    @Query("cursor") cursor?: string | string[],
    @Query("limit") limit?: string | string[],
  ) {
    return this.matchesService.getCommentary(matchId, {
      cycleId,
      innings,
      filter,
      cursor,
      limit,
    });
  }

  @Public()
  @Get(":id/innings/:innings/summary")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getInningsSummary(
    @Param("id") matchId: string,
    @Param("innings") innings: string,
    @Query("cycleId") cycleId?: string | string[],
  ) {
    return this.matchesService.getInningsSummary(matchId, innings, cycleId);
  }

  @Public()
  @Get(":id/innings/:innings/highlights")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getInningsHighlights(
    @Param("id") matchId: string,
    @Param("innings") innings: string,
    @Query("cycleId") cycleId?: string | string[],
  ) {
    return this.matchesService.getInningsHighlights(matchId, innings, cycleId);
  }

  @Post(":id/simulate")
  @Roles("admin")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  simulateMatch(
    @Param("id") matchId: string,
    @CurrentUser() user: AuthUserContext,
    @RequestId() requestId: string,
    @Body(new ZodValidationPipe(SimulateRequestSchema)) _body?: SimulateRequest,
  ): Promise<Ball> {
    return this.matchesService.simulateStep(matchId, user, requestId);
  }
}
