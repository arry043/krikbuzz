import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AskController } from "./ask.controller";
import { AskRateLimitService } from "./services/ask-rate-limit.service";
import { AskService } from "./services/ask.service";

@Module({
  imports: [AuthModule],
  controllers: [AskController],
  providers: [AskRateLimitService, AskService],
  exports: [AskService],
})
export class AskModule {}
