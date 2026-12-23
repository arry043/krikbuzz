import { Inject, Injectable, OnModuleDestroy } from "@nestjs/common";

import type { ApiEnv } from "@krikbuzz/config";
import type { DependencyStatus } from "@krikbuzz/contracts";
import { createDatabasePool, pingDatabase, type Pool } from "@krikbuzz/database";
import { createRedisClient, pingRedis, type Redis } from "@krikbuzz/redis";

import { API_ENV_TOKEN } from "../../config/app-config.tokens";

export interface ReadinessChecks {
  postgres: DependencyStatus;
  redis: DependencyStatus;
}

export interface DependencyProbe {
  check(): Promise<ReadinessChecks>;
}

@Injectable()
export class InfrastructureDependencyProbe implements DependencyProbe, OnModuleDestroy {
  private readonly pool: Pool;
  private readonly redis: Redis;

  constructor(@Inject(API_ENV_TOKEN) env: ApiEnv) {
    this.pool = createDatabasePool({
      connectionString: env.DATABASE_URL,
      max: 3,
      connectionTimeoutMillis: 2000,
    });
    this.redis = createRedisClient({
      url: env.REDIS_URL,
      connectTimeoutMs: 2000,
      lazyConnect: true,
    });
  }

  async check(): Promise<ReadinessChecks> {
    const [dbResult, redisResult] = await Promise.all([
      pingDatabase(this.pool, 2000),
      pingRedis(this.redis, 2000),
    ]);

    return {
      postgres: dbResult.ok ? "ok" : "unavailable",
      redis: redisResult.ok ? "ok" : "unavailable",
    };
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.pool.end(), this.redis.quit()]);
  }
}
