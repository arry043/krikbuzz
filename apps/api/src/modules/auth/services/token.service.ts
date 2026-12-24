import crypto from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import jwt, { type SignOptions } from "jsonwebtoken";

import type { ApiEnv } from "@krikbuzz/config";
import type { UserRoleValue } from "@krikbuzz/database";

import { API_ENV_TOKEN } from "../../../config/app-config.tokens";
import {
  DEFAULT_ACCESS_EXPIRES_IN,
  DEFAULT_REFRESH_EXPIRES_IN,
  DEFAULT_REFRESH_TTL_MS,
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
} from "../auth.constants";
import type { AccessTokenPayload } from "../types/auth.types";

export function parseDurationMs(value: string, fallbackMs: number): number {
  const trimmed = value.trim();
  const match = /^(\d+)(ms|s|m|h|d)$/i.exec(trimmed);
  if (!match) {
    return fallbackMs;
  }
  const amount = Number(match[1]);
  const unit = match[2]!.toLowerCase();
  switch (unit) {
    case "ms":
      return amount;
    case "s":
      return amount * 1000;
    case "m":
      return amount * 60 * 1000;
    case "h":
      return amount * 60 * 60 * 1000;
    case "d":
      return amount * 24 * 60 * 60 * 1000;
    default:
      return fallbackMs;
  }
}

@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  public readonly accessExpiresIn: string;
  public readonly refreshTtlMs: number;

  constructor(@Inject(API_ENV_TOKEN) env: ApiEnv) {
    if (env.NODE_ENV === "production") {
      if (!env.JWT_ACCESS_SECRET || env.JWT_ACCESS_SECRET.length < 32) {
        throw new Error(
          "JWT_ACCESS_SECRET must be configured with >= 32 characters in production.",
        );
      }
      if (!env.JWT_REFRESH_SECRET || env.JWT_REFRESH_SECRET.length < 32) {
        throw new Error(
          "JWT_REFRESH_SECRET must be configured with >= 32 characters in production.",
        );
      }
      this.accessSecret = env.JWT_ACCESS_SECRET;
      this.refreshSecret = env.JWT_REFRESH_SECRET;
    } else {
      this.accessSecret =
        env.JWT_ACCESS_SECRET && env.JWT_ACCESS_SECRET.length >= 16
          ? env.JWT_ACCESS_SECRET
          : crypto.randomBytes(32).toString("hex");
      this.refreshSecret =
        env.JWT_REFRESH_SECRET && env.JWT_REFRESH_SECRET.length >= 16
          ? env.JWT_REFRESH_SECRET
          : crypto.randomBytes(32).toString("hex");
    }

    this.accessExpiresIn = env.JWT_ACCESS_EXPIRES_IN || DEFAULT_ACCESS_EXPIRES_IN;
    this.refreshTtlMs = parseDurationMs(
      env.JWT_REFRESH_EXPIRES_IN || DEFAULT_REFRESH_EXPIRES_IN,
      DEFAULT_REFRESH_TTL_MS,
    );
  }

  signAccessToken(params: { sub: string; role: UserRoleValue; sid: string }): string {
    const options: SignOptions = {
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: this.accessExpiresIn as SignOptions["expiresIn"],
    };

    return jwt.sign(
      {
        sub: params.sub,
        role: params.role,
        sid: params.sid,
      },
      this.accessSecret,
      options,
    );
  }

  verifyAccessToken(token: string): AccessTokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.accessSecret, {
        algorithms: [JWT_ALGORITHM],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });

      if (typeof decoded !== "object" || decoded === null) {
        return null;
      }

      const payload = decoded as Partial<AccessTokenPayload>;
      if (
        typeof payload.sub !== "string" ||
        typeof payload.sid !== "string" ||
        (payload.role !== "fan" && payload.role !== "admin")
      ) {
        return null;
      }

      return payload as AccessTokenPayload;
    } catch {
      return null;
    }
  }

  generateOpaqueRefreshToken(): string {
    return crypto.randomBytes(48).toString("base64url");
  }

  hashRefreshToken(rawToken: string): string {
    return crypto.createHmac("sha256", this.refreshSecret).update(rawToken).digest("hex");
  }
}
