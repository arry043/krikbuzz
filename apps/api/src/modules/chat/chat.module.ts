import { Module } from "@nestjs/common";
import { ChatController } from "./chat.controller";
import { ChatRateLimitService } from "./services/chat-rate-limit.service";
import { ChatService } from "./services/chat.service";

@Module({
  controllers: [ChatController],
  providers: [ChatRateLimitService, ChatService],
  exports: [ChatService, ChatRateLimitService],
})
export class ChatModule {}
