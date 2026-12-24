import { HttpStatus, Inject, Injectable } from "@nestjs/common";

import { parseAllowedOrigins, type ApiEnv } from "@krikbuzz/config";
import {
  ERROR_CODES,
  type AuthenticatedUser,
  type AuthSessionResponse,
  type LoginRequest,
  type SignupRequest,
} from "@krikbuzz/contracts";
import {
  createUser,
  findUserByEmail,
  isUniqueConstraintError,
  normalizeEmail,
  updateUserPasswordHash,
  type User,
} from "@krikbuzz/database";

import { AppApiException } from "../../common/exceptions/api.exception";
import { API_ENV_TOKEN } from "../../config/app-config.tokens";
import { DatabaseService } from "../database/database.service";
import { PasswordService } from "./services/password.service";
import { SessionService } from "./services/session.service";
import { TokenService } from "./services/token.service";

// Precomputed Argon2id hash of an unused random string for constant-time unknown-email login checks.
const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$c29tZXJhbmRvbXNhbHQxMjM$8vQ2Z1X7k3J9w4L6p2N8m1R5t7Y9u3I5o7P9a1S3d5F";

export function toAuthenticatedUser(user: User): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role === "admin" ? "admin" : "fan",
    avatar: user.avatar ?? null,
  };
}

export interface SessionIssuanceResult {
  body: AuthSessionResponse;
  refreshToken: string;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  private readonly allowedOrigins: Set<string>;

  constructor(
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(SessionService) private readonly sessionService: SessionService,
    @Inject(TokenService) private readonly tokenService: TokenService,
  ) {
    const origins = new Set(parseAllowedOrigins(env.APP_ORIGIN));
    try {
      origins.add(new URL(env.APP_URL).origin);
    } catch {
      // Ignore malformed APP_URL fallback
    }
    if (env.NODE_ENV !== "production") {
      for (const o of Array.from(origins)) {
        if (o.includes("://localhost")) {
          origins.add(o.replace("://localhost", "://127.0.0.1"));
        } else if (o.includes("://127.0.0.1")) {
          origins.add(o.replace("://127.0.0.1", "://localhost"));
        }
      }
    }
    this.allowedOrigins = origins;
  }

  assertTrustedOrigin(originHeader?: string, refererHeader?: string): void {
    const candidate = originHeader ?? this.extractOriginFromReferer(refererHeader);
    if (!candidate) {
      return;
    }
    if (!this.allowedOrigins.has(candidate)) {
      throw new AppApiException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN,
        "Untrusted request origin.",
      );
    }
  }

  private extractOriginFromReferer(referer?: string): string | undefined {
    if (!referer) return undefined;
    try {
      return new URL(referer).origin;
    } catch {
      return undefined;
    }
  }

  async signup(input: SignupRequest): Promise<SessionIssuanceResult> {
    const email = normalizeEmail(input.email);
    const passwordHash = await this.passwordService.hash(input.password);

    try {
      const created = await this.db.prisma.$transaction(async (tx) => {
        const user = await createUser(tx, {
          email,
          passwordHash,
          name: input.name.trim(),
          role: "fan",
        });

        const issued = await this.sessionService.createNewSession(user.id, tx);
        return { user, issued };
      });

      const token = this.tokenService.signAccessToken({
        sub: created.user.id,
        role: "fan",
        sid: created.issued.sessionId,
      });

      return {
        body: {
          token,
          user: toAuthenticatedUser(created.user),
        },
        refreshToken: created.issued.refreshToken,
        expiresAt: created.issued.expiresAt,
      };
    } catch (error) {
      if (isUniqueConstraintError(error, "email")) {
        throw new AppApiException(
          HttpStatus.CONFLICT,
          ERROR_CODES.EMAIL_TAKEN,
          "An account with this email already exists.",
        );
      }
      throw error;
    }
  }

  async login(input: LoginRequest): Promise<SessionIssuanceResult> {
    const email = normalizeEmail(input.email);
    const user = await findUserByEmail(this.db.prisma, email);

    if (!user) {
      await this.passwordService.verify(DUMMY_ARGON2_HASH, input.password);
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_CREDENTIALS,
        "Invalid email or password.",
      );
    }

    const valid = await this.passwordService.verify(user.password_hash, input.password);
    if (!valid) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_CREDENTIALS,
        "Invalid email or password.",
      );
    }

    if (this.passwordService.needsRehash(user.password_hash)) {
      const upgradedHash = await this.passwordService.hash(input.password);
      await updateUserPasswordHash(this.db.prisma, user.id, upgradedHash);
    }

    const issued = await this.sessionService.createNewSession(user.id);
    const role = user.role === "admin" ? "admin" : "fan";
    const token = this.tokenService.signAccessToken({
      sub: user.id,
      role,
      sid: issued.sessionId,
    });

    return {
      body: {
        token,
        user: toAuthenticatedUser(user),
      },
      refreshToken: issued.refreshToken,
      expiresAt: issued.expiresAt,
    };
  }

  async refresh(rawRefreshToken: string | undefined): Promise<SessionIssuanceResult> {
    if (!rawRefreshToken) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_TOKEN,
        "Refresh session is missing or invalid.",
      );
    }

    const rotated = await this.sessionService.rotateSession(rawRefreshToken);
    if (rotated.result.status !== "rotated" || !rotated.newRefreshToken || !rotated.newExpiresAt) {
      throw new AppApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_TOKEN,
        "Refresh session is expired or revoked.",
      );
    }

    const user = rotated.result.user;
    const role = user.role === "admin" ? "admin" : "fan";
    const token = this.tokenService.signAccessToken({
      sub: user.id,
      role,
      sid: rotated.result.sessionId,
    });

    return {
      body: {
        token,
        user: toAuthenticatedUser(user),
      },
      refreshToken: rotated.newRefreshToken,
      expiresAt: rotated.newExpiresAt,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    await this.sessionService.revokeByRefreshToken(rawRefreshToken);
  }
}
