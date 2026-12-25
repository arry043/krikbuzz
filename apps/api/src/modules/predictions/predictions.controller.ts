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
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  SubmitPredictionRequestSchema,
  type MyPredictionsResponse,
  type Prediction,
  type PredictionDistributionResponse,
  type SubmitPredictionRequest,
} from "@krikbuzz/contracts";
import type { PersonalPredictionStats } from "@krikbuzz/database";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import { TokenService } from "../auth/services/token.service";
import type { AuthUserContext } from "../auth/types/auth.types";
import { PredictionsService } from "./predictions.service";

@Controller("matches/:id/predictions")
export class PredictionsController {
  constructor(
    @Inject(PredictionsService) private readonly predictionsService: PredictionsService,
    @Inject(TokenService) private readonly tokenService: TokenService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  submitPrediction(
    @Param("id") matchId: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(SubmitPredictionRequestSchema)) body: SubmitPredictionRequest,
  ): Promise<Prediction> {
    return this.predictionsService.submitPrediction(matchId, user.id, body);
  }

  @Get("me")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "private, no-store")
  getMyPredictions(
    @Param("id") matchId: string,
    @CurrentUser() user: AuthUserContext,
    @Query("cycleId") cycleId?: string | string[],
    @Query("innings") innings?: string | string[],
    @Query("status") status?: string | string[],
    @Query("cursor") cursor?: string | string[],
    @Query("limit") limit?: string | string[],
  ): Promise<MyPredictionsResponse> {
    return this.predictionsService.getMyPredictions(matchId, user.id, {
      cycleId,
      innings,
      status,
      cursor,
      limit,
    });
  }

  @Get("me/stats")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "private, no-store")
  getMyStats(
    @Param("id") matchId: string,
    @CurrentUser() user: AuthUserContext,
  ): Promise<PersonalPredictionStats> {
    return this.predictionsService.getMyStats(matchId, user.id);
  }

  @Public()
  @Get("distribution")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "private, no-store")
  async getDistribution(
    @Param("id") matchId: string,
    @Req() request: Request,
    @Query("cycleId") cycleId?: string | string[],
    @Query("innings") innings?: string | string[],
    @Query("over") over?: string | string[],
  ): Promise<PredictionDistributionResponse> {
    let userId: string | undefined;
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const payload = await this.tokenService.verifyAccessToken(authHeader.slice(7).trim());
        userId = payload?.sub;
      } catch {
        userId = undefined;
      }
    }
    return this.predictionsService.getDistribution(matchId, userId, {
      cycleId,
      innings,
      over,
    });
  }
}
