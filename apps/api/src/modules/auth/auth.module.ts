import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { UsersModule } from "../users/users.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AccessTokenGuard } from "./guards/access-token.guard";
import { RolesGuard } from "./guards/roles.guard";
import { AuthRateLimitService } from "./services/auth-rate-limit.service";
import { PasswordService } from "./services/password.service";
import { SessionService } from "./services/session.service";
import { TokenService } from "./services/token.service";

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    PasswordService,
    TokenService,
    SessionService,
    AuthRateLimitService,
    AuthService,
    {
      provide: APP_GUARD,
      useClass: AccessTokenGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [PasswordService, TokenService, SessionService, AuthRateLimitService, AuthService],
})
export class AuthModule {}
