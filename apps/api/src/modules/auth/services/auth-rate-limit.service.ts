import crypto from "node:crypto";
import { HttpStatus, Inject, Injectable, OnModuleDestroy } from "@nestjs/common";
import type { Request, Response } from "express";

import type { ApiEnv } from "@krikbuzz/config";
import { ERROR_CODES } from "@krikbuzz/contracts";
import type { Logger } from "@krikbuzz/logger";
import { createRedisClient, type Redis } from "@krikbuzz/redis";

import { AppApiException } from "../../../common/exceptions/api.exception";
import { API_ENV_TOKEN, LOGGER_TOKEN } from "../../../config/app-config.tokens";

const RATE_LIMIT_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local pttl = redis.call("PTTL", KEYS[1])
return { current, pttl }
`;

export interface RateLimitCheckInput {
  action: "login" | "signup" | "refresh";
  request: Request;
  response: Response;
  normalizedEmail?: string;
}

@Injectable()
export class AuthRateLimitService implements OnModuleDestroy {
  private readonly redis: Redis;
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(
    @Inject(API_ENV_TOKEN) env: ApiEnv,
    @Inject(LOGGER_TOKEN) private readonly logger: Logger,
  ) {
    this.maxAttempts = env.AUTH_RATE_LIMIT_MAX ?? 10;
    this.windowMs = env.AUTH_RATE_LIMIT_WINDOW_MS ?? 60000;
    this.redis = createRedisClient({
      url: env.REDIS_URL,
      connectTimeoutMs: 1500,
      lazyConnect: true,
    });
  }

  private hashIdentifier(value: string): string {
    return crypto.createHash("sha256").update(value).digest("hex").slice(0, 24);
  }

  private extractClientIp(request: Request): string {
    // Express resolves request.ip safely via `trust proxy` configuration.
    return request.ip || request.socket?.remoteAddress || "unknown";
  }

  private async incrementKey(key: string): Promise<{ count: number; ttlMs: number } | null> {
    try {
      if (
        this.redis.status === "wait" ||
        this.redis.status === "close" ||
        this.redis.status === "end"
      ) {
        await this.redis.connect();
      }
      const res = (await this.redis.eval(RATE_LIMIT_LUA, 1, key, String(this.windowMs))) as [
        number,
        number,
      ];
      return {
        count: Number(res[0]),
        ttlMs: Math.max(1000, Number(res[1]) > 0 ? Number(res[1]) : this.windowMs),
      };
    } catch (error) {
      this.logger.warn("Auth rate limiter Redis check degraded", {
        error: error instanceof Error ? error.name : "RedisError",
      });
      return null;
    }
  }

  async enforce(input: RateLimitCheckInput): Promise<void> {
    const ipHash = this.hashIdentifier(this.extractClientIp(input.request));
    const keys = [`rl:auth:${input.action}:ip:${ipHash}`];

    if (input.normalizedEmail) {
      const emailHash = this.hashIdentifier(input.normalizedEmail);
      keys.push(`rl:auth:${input.action}:acct:${emailHash}`);
    }

    const results = await Promise.all(keys.map((key) => this.incrementKey(key)));

    for (const res of results) {
      if (res && res.count > this.maxAttempts) {
        const retryAfterSeconds = Math.max(1, Math.ceil(res.ttlMs / 1000));
        input.response.setHeader("Retry-After", String(retryAfterSeconds));
        throw new AppApiException(
          HttpStatus.TOO_MANY_REQUESTS,
          ERROR_CODES.RATE_LIMITED,
          "Too many requests. Please try again later.",
          { retryAfterSeconds },
        );
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => {});
  }
}
