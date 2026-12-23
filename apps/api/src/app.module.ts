import { Global, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { loadApiEnv } from "@krikbuzz/config";
import { createLogger } from "@krikbuzz/logger";

import { ApiExceptionFilter } from "./common/filters/api-exception.filter";
import { API_ENV_TOKEN, LOGGER_TOKEN } from "./config/app-config.tokens";
import { HealthModule } from "./modules/health/health.module";

@Global()
@Module({
  imports: [HealthModule],
  providers: [
    {
      provide: API_ENV_TOKEN,
      useFactory: () => loadApiEnv(),
    },
    {
      provide: LOGGER_TOKEN,
      useFactory: (env: ReturnType<typeof loadApiEnv>) =>
        createLogger({
          service: "api",
          instanceId: env.INSTANCE_ID,
          env: env.NODE_ENV,
          level: env.LOG_LEVEL,
        }),
      inject: [API_ENV_TOKEN],
    },
    {
      provide: APP_FILTER,
      useClass: ApiExceptionFilter,
    },
  ],
  exports: [API_ENV_TOKEN, LOGGER_TOKEN],
})
export class AppModule {}
