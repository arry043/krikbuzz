import crypto from "node:crypto";
import { HttpStatus, Inject, Injectable, OnModuleDestroy } from "@nestjs/common";
import type { Response } from "express";

import type { ApiEnv } from "@krikbuzz/config";
import type { Logger } from "@krikbuzz/logger";
import { createRedisClient, type Redis } from "@krikbuzz/redis";

import { AppApiException } from "../../../common/exceptions/api.exception";
import { API_ENV_TOKEN, LOGGER_TOKEN } from "../../../config/app-config.tokens";

const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
local cutoff = now - window

redis.call("ZREMRANGEBYSCORE", key, "-inf", cutoff)
local count = redis.call("ZCARD", key)

if count >= limit then
  local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
  local retryMs = window
  if oldest[2] ~= nil then
    retryMs = math.max(100, math.ceil((tonumber(oldest[2]) + window) - now))
  end
  return { 0, count, retryMs }
end

redis.call("ZADD", key, now, member)
redis.call("PEXPIRE", key, window + 1000)
return { 1, count + 1, window }
`;

@Injectable()
export class AskRateLimitService implements OnModuleDestroy {
  private readonly redis: Redis;
  private readonly maxAttempts: number;
  private readonly windowMs = 60_000;

  constructor(
    @Inject(API_ENV_TOKEN) env: ApiEnv,
    @Inject(LOGGER_TOKEN) private readonly logger: Logger,
  ) {
    this.maxAttempts = Number(process.env.AI_ASK_RATE_LIMIT || 15);
    this.redis = createRedisClient({
      url: env.REDIS_URL,
      connectTimeoutMs: 1500,
      lazyConnect: true,
    });
  }

  getRedisClient(): Redis {
    return this.redis;
  }

  async consumeOrThrow(matchId: string, actorKey: string, response?: Response): Promise<void> {
    const key = `rl:ask:${matchId}:${actorKey}`;
    const now = Date.now();
    const member = `${now}:${crypto.randomBytes(6).toString("hex")}`;

    let allowed = true;
    let count = 1;
    let retryMs = this.windowMs;

    try {
      if (
        this.redis.status === "wait" ||
        this.redis.status === "close" ||
        this.redis.status === "end"
      ) {
        await this.redis.connect();
      }
      const res = (await this.redis.eval(
        SLIDING_WINDOW_LUA,
        1,
        key,
        String(now),
        String(this.windowMs),
        String(this.maxAttempts),
        member,
      )) as [number, number, number];
      allowed = Number(res[0]) === 1;
      count = Number(res[1]);
      retryMs = Number(res[2]);
    } catch (err) {
      this.logger.warn("Ask rate limiter Redis unavailable; allowing request", { err });
      return;
    }

    if (response) {
      response.setHeader("X-RateLimit-Limit", String(this.maxAttempts));
      response.setHeader("X-RateLimit-Remaining", String(Math.max(0, this.maxAttempts - count)));
    }

    if (!allowed) {
      const retryAfterSec = Math.max(1, Math.ceil(retryMs / 1000));
      if (response) {
        response.setHeader("Retry-After", String(retryAfterSec));
      }
      throw new AppApiException(
        HttpStatus.TOO_MANY_REQUESTS,
        "RATE_LIMITED",
        `Too many Ask requests. Try again in ${retryAfterSec}s.`,
        { retryAfterSeconds: retryAfterSec },
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis.status !== "end") {
      await this.redis.quit().catch(() => {});
    }
  }
}
