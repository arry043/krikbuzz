import { Controller, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { ERROR_CODES } from "@krikbuzz/contracts";

import { AppApiException } from "../../common/exceptions/api.exception";
import { Roles } from "../auth/decorators/roles.decorator";

@Controller("matches")
export class MatchesController {
  /**
   * PHASE-02 authorization boundary for POST /api/matches/:id/simulate.
   * AccessTokenGuard (401) and RolesGuard (403) run before any route logic.
   * Authorized administrators receive 503 SERVICE_UNAVAILABLE until PHASE-03
   * implements the live cricket simulation writer.
   */
  @Post(":id/simulate")
  @Roles("admin")
  @HttpCode(HttpStatus.OK)
  simulateMatch(@Param("id") _matchId: string): never {
    throw new AppApiException(
      HttpStatus.SERVICE_UNAVAILABLE,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      "Match simulation engine is scheduled for PHASE-03.",
    );
  }
}
