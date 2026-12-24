import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import type { Server } from "node:http";

import { loadApiEnv, type ApiEnv } from "@krikbuzz/config";

import { AppModule } from "../../../app.module";
import { requestIdMiddleware } from "../../../common/middleware/request-id.middleware";
import { API_ENV_TOKEN } from "../../../config/app-config.tokens";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://krikbuzz_test:krikbuzz_test_local_only@127.0.0.1:55432/krikbuzz_test?schema=public";

export const TEST_REDIS_URL = process.env.TEST_REDIS_URL || "redis://127.0.0.1:56379";

export async function createAuthTestApp(overrides: Partial<ApiEnv> = {}): Promise<{
  app: INestApplication;
  server: Server;
  env: ApiEnv;
}> {
  const env = loadApiEnv({
    NODE_ENV: "test",
    APP_NAME: "Krikbuzz Live",
    APP_PHASE: "PHASE-02",
    LOG_LEVEL: "fatal",
    INSTANCE_ID: "api-test",
    API_PORT: "4099",
    WEB_PORT: "3000",
    APP_URL: "http://localhost:8080",
    APP_ORIGIN: "http://localhost:8080,http://localhost:3000",
    DATABASE_URL: TEST_DATABASE_URL,
    REDIS_URL: TEST_REDIS_URL,
    JWT_ACCESS_SECRET: "test_access_secret_at_least_32_characters_long_01",
    JWT_REFRESH_SECRET: "test_refresh_secret_at_least_32_characters_long_02",
    JWT_ACCESS_EXPIRES_IN: "15m",
    JWT_REFRESH_EXPIRES_IN: "7d",
    AUTH_RATE_LIMIT_MAX: "100",
    AUTH_RATE_LIMIT_WINDOW_MS: "60000",
    ...Object.fromEntries(
      Object.entries(overrides).map(([k, v]) => [k, v === undefined ? undefined : String(v)]),
    ),
  });

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(API_ENV_TOKEN)
    .useValue(env)
    .compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix("api");
  app.use(requestIdMiddleware);
  app.use((_req: unknown, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
    res.setHeader("X-Instance-Id", env.INSTANCE_ID);
    next();
  });
  app.use(cookieParser());
  await app.init();

  return {
    app,
    server: app.getHttpServer() as Server,
    env,
  };
}
