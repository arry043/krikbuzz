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
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";
import {
  AskQuestionRequestSchema,
  type AskQuestionRequest,
  type AskQuestionResponse,
} from "@krikbuzz/contracts";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import { TokenService } from "../auth/services/token.service";
import type { AuthUserContext } from "../auth/types/auth.types";
import { AskService } from "./services/ask.service";

@Controller("matches/:id/ask")
export class AskController {
  constructor(
    @Inject(AskService) private readonly askService: AskService,
    @Inject(TokenService) private readonly tokenService: TokenService,
  ) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  ask(
    @Param("id") matchId: string,
    @Body(new ZodValidationPipe(AskQuestionRequestSchema)) body: AskQuestionRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AskQuestionResponse> {
    let userId: string | undefined;
    const authHeader = request.headers.authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      try {
        const verified = this.tokenService.verifyAccessToken(authHeader.slice(7).trim());
        userId = verified?.sub;
      } catch {
        // Guest fallback if header is absent/expired on public endpoint
      }
    }
    const ip = request.ip || request.socket?.remoteAddress || "unknown";
    return this.askService.askQuestion(matchId, body, { userId, ip }, response);
  }

  @Get("history")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  getMyHistory(@Param("id") matchId: string, @CurrentUser() user: AuthUserContext) {
    return this.askService.getMyHistory(matchId, user.id);
  }
}
