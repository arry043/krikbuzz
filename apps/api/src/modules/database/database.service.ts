import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";

import type { ApiEnv } from "@krikbuzz/config";
import {
  disconnectSharedPrismaClient,
  getSharedPrismaClient,
  pingPrismaDatabase,
  type DatabaseHealthResult,
  type PrismaClient,
} from "@krikbuzz/database";
import type { Logger } from "@krikbuzz/logger";

import { API_ENV_TOKEN, LOGGER_TOKEN } from "../../config/app-config.tokens";

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  public readonly prisma: PrismaClient;

  constructor(
    @Inject(API_ENV_TOKEN) env: ApiEnv,
    @Inject(LOGGER_TOKEN) private readonly logger: Logger,
  ) {
    this.prisma = getSharedPrismaClient({
      connectionString: env.DATABASE_URL,
      logQueries: env.LOG_LEVEL === "debug" || env.LOG_LEVEL === "trace",
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.prisma.$connect();
    } catch (error) {
      // Log sanitized failure without blocking NestJS boot; readiness probe reports status.
      this.logger.warn("Initial PostgreSQL connection failed during startup", {
        error: error instanceof Error ? error.name : "ConnectionError",
      });
    }
  }

  async ping(timeoutMs = 2000): Promise<DatabaseHealthResult> {
    return pingPrismaDatabase(this.prisma, timeoutMs);
  }

  async onModuleDestroy(): Promise<void> {
    await disconnectSharedPrismaClient();
  }
}
