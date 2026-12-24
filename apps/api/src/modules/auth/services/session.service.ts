import crypto from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import {
  consumeAndRotateSession,
  createSession,
  revokeSessionByTokenHash,
  type DbClient,
  type RotateSessionResult,
} from "@krikbuzz/database";

import { DatabaseService } from "../../database/database.service";
import { TokenService } from "./token.service";

export interface IssuedRefreshSession {
  sessionId: string;
  family: string;
  refreshToken: string;
  expiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(TokenService) private readonly tokenService: TokenService,
  ) {}

  async createNewSession(userId: string, tx?: DbClient): Promise<IssuedRefreshSession> {
    const refreshToken = this.tokenService.generateOpaqueRefreshToken();
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    const family = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + this.tokenService.refreshTtlMs);

    const session = await createSession(tx ?? this.db.prisma, {
      userId,
      tokenHash,
      family,
      expiresAt,
    });

    return {
      sessionId: session.id,
      family: session.family,
      refreshToken,
      expiresAt,
    };
  }

  async rotateSession(rawRefreshToken: string): Promise<{
    result: RotateSessionResult;
    newRefreshToken?: string;
    newExpiresAt?: Date;
  }> {
    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const newRefreshToken = this.tokenService.generateOpaqueRefreshToken();
    const newTokenHash = this.tokenService.hashRefreshToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + this.tokenService.refreshTtlMs);

    const result = await consumeAndRotateSession(this.db.prisma, {
      tokenHash,
      newTokenHash,
      newExpiresAt,
    });

    if (result.status !== "rotated") {
      return { result };
    }

    return {
      result,
      newRefreshToken,
      newExpiresAt,
    };
  }

  async revokeByRefreshToken(rawRefreshToken: string): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    await revokeSessionByTokenHash(this.db.prisma, tokenHash);
  }
}
