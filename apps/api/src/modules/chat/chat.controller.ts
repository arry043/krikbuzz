import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import {
  AdminRemoveChatRequestSchema,
  type AdminRemoveChatRequest,
  PostChatRequestSchema,
  ReportChatMessageRequestSchema,
  type ChatHistoryResponse,
  type ChatMessage,
  type PostChatRequest,
  type ReportChatMessageRequest,
  type ReportChatMessageResponse,
} from "@krikbuzz/contracts";

import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import { Roles } from "../auth/decorators/roles.decorator";
import type { AuthUserContext } from "../auth/types/auth.types";
import { ChatService } from "./services/chat.service";

@Controller("matches/:id/chat")
export class ChatController {
  constructor(@Inject(ChatService) private readonly chatService: ChatService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header("Cache-Control", "no-store")
  postMessage(
    @Param("id") matchId: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(PostChatRequestSchema)) body: PostChatRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ChatMessage> {
    return this.chatService.postMessage(matchId, user.id, body, response);
  }

  @Public()
  @Get()
  @Header("Cache-Control", "no-store")
  getHistory(
    @Param("id") matchId: string,
    @Query("before") before?: string,
    @Query("limit") limitRaw?: string,
  ): Promise<ChatHistoryResponse> {
    const limit = limitRaw ? Number(limitRaw) : undefined;
    return this.chatService.getHistory(matchId, before, Number.isFinite(limit) ? limit : undefined);
  }

  @Post(":messageId/report")
  @HttpCode(HttpStatus.CREATED)
  reportMessage(
    @Param("id") matchId: string,
    @Param("messageId") messageId: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(ReportChatMessageRequestSchema)) body: ReportChatMessageRequest,
  ): Promise<ReportChatMessageResponse> {
    return this.chatService.reportMessage(matchId, messageId, user.id, body);
  }

  @Roles("admin")
  @Delete(":messageId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMessageAdmin(
    @Param("id") matchId: string,
    @Param("messageId") messageId: string,
    @CurrentUser() user: AuthUserContext,
    @Body(new ZodValidationPipe(AdminRemoveChatRequestSchema)) body: AdminRemoveChatRequest,
  ): Promise<void> {
    await this.chatService.removeMessageAdmin(matchId, messageId, user.id, body.reason);
  }
}
