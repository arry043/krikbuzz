import { Global, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { loadApiEnv } from "@krikbuzz/config";
import { createLogger } from "@krikbuzz/logger";

import { ApiExceptionFilter } from "./common/filters/api-exception.filter";
import { API_ENV_TOKEN, LOGGER_TOKEN } from "./config/app-config.tokens";
import { AiModule } from "./modules/ai/ai.module";
import { AdminModule } from "./modules/admin/admin.module";
import { AskModule } from "./modules/ask/ask.module";
import { AuthModule } from "./modules/auth/auth.module";
import { ChatModule } from "./modules/chat/chat.module";
import { DatabaseModule } from "./modules/database/database.module";
import { HealthModule } from "./modules/health/health.module";
import { LeaderboardModule } from "./modules/leaderboard/leaderboard.module";
import { MatchesModule } from "./modules/matches/matches.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { PredictionsModule } from "./modules/predictions/predictions.module";
import { UsersModule } from "./modules/users/users.module";
import { WebsocketModule } from "./modules/websocket/websocket.module";

@Global()
@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    UsersModule,
    AdminModule,
    AiModule,
    AskModule,
    AuthModule,
    ChatModule,
    MatchesModule,
    NotificationsModule,
    PredictionsModule,
    LeaderboardModule,
    WebsocketModule,
  ],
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
