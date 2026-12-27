import { CanActivate, type ExecutionContext, HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { Response } from "express";
import { Reflector } from "@nestjs/core";

import { ERROR_CODES, UserPreferencesSchema, type UserPreferences } from "@krikbuzz/contracts";
import { findSessionById } from "@krikbuzz/database";

import { AppApiException } from "../../../common/exceptions/api.exception";
import { DatabaseService } from "../../database/database.service";
import { IS_PUBLIC_KEY } from "../auth.constants";
import { TokenService } from "../services/token.service";
import type { AuthenticatedRequest } from "../types/auth.types";

const DEFAULT_PREFERENCES: UserPreferences = UserPreferencesSchema.parse({});

export function normalizeStoredPreferences(raw: unknown): UserPreferences {
  const parsed = UserPreferencesSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(TokenService) private readonly tokenService: TokenService,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    context.switchToHttp().getResponse<Response>().setHeader("Cache-Control", "private, no-store");
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.AUTH_REQUIRED,
        "Authentication is required.",
      );
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_TOKEN,
        "Invalid or expired access token.",
      );
    }

    const payload = this.tokenService.verifyAccessToken(token);
    if (!payload) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_TOKEN,
        "Invalid or expired access token.",
      );
    }

    const session = await findSessionById(this.db.prisma, payload.sid);
    if (
      !session ||
      session.user_id !== payload.sub ||
      session.revoked_at !== null ||
      session.expires_at.getTime() <= Date.now()
    ) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_TOKEN,
        "Session has been revoked or expired.",
      );
    }

    const user = session.ref_user_id;
    const role = user.role === "admin" ? "admin" : "fan";

    request.authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
      avatar: user.avatar ?? null,
      sessionId: session.id,
      family: session.family,
      preferences: normalizeStoredPreferences(user.preferences),
      restrictedUntil: user.restricted_until ?? null,
    };

    return true;
  }
}
