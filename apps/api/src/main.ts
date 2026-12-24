import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import helmet from "helmet";

import { parseAllowedOrigins, type ApiEnv } from "@krikbuzz/config";
import type { Logger } from "@krikbuzz/logger";

import { AppModule } from "./app.module";
import { requestIdMiddleware } from "./common/middleware/request-id.middleware";
import { API_ENV_TOKEN, LOGGER_TOKEN } from "./config/app-config.tokens";
import { WebsocketService } from "./modules/websocket/websocket.service";

export async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ["error", "warn"],
  });

  const env = app.get<ApiEnv>(API_ENV_TOKEN);
  const logger = app.get<Logger>(LOGGER_TOKEN);

  app.set("trust proxy", 1);
  app.setGlobalPrefix("api");
  app.use(requestIdMiddleware);
  app.use((_req: unknown, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
    res.setHeader("X-Instance-Id", env.INSTANCE_ID);
    next();
  });
  app.use(cookieParser());
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "same-site" },
    }),
  );

  const allowedOrigins = parseAllowedOrigins(env.APP_ORIGIN);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "X-Instance-Id", "Retry-After"],
  });

  app.enableShutdownHooks();

  const wsService = app.get(WebsocketService);
  wsService.attachToServer(app.getHttpServer());

  await app.listen(env.API_PORT, "0.0.0.0");

  logger.info("Krikbuzz API listening", {
    port: env.API_PORT,
    phase: env.APP_PHASE,
    healthPath: "/api/health",
    readinessPath: "/api/health/ready",
  });
}

void bootstrap();
