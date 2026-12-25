import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  UsePipes,
} from "@nestjs/common";
import {
  SubscribeNotificationRequestSchema,
  UnsubscribeNotificationRequestSchema,
  type SubscribeNotificationRequest,
  type UnsubscribeNotificationRequest,
} from "@krikbuzz/contracts";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import type { AuthUserContext } from "../auth/types/auth.types";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
export class NotificationsController {
  constructor(
    @Inject(NotificationsService) private readonly notificationsService: NotificationsService,
  ) {}

  @Public()
  @Get("public-key")
  getPublicKey() {
    return this.notificationsService.getPublicKey();
  }

  @Get("status")
  getStatus(@CurrentUser() user: AuthUserContext, @Query("matchId") matchId?: string) {
    return this.notificationsService.getStatus(user.id, matchId);
  }

  @Post("subscribe")
  @HttpCode(200)
  @UsePipes(new ZodValidationPipe(SubscribeNotificationRequestSchema))
  subscribe(@CurrentUser() user: AuthUserContext, @Body() body: SubscribeNotificationRequest) {
    return this.notificationsService.subscribe({
      userId: user.id,
      matchId: body.matchId,
      subscription: body.subscription,
    });
  }

  @Delete("unsubscribe")
  @HttpCode(204)
  @UsePipes(new ZodValidationPipe(UnsubscribeNotificationRequestSchema))
  async unsubscribe(
    @CurrentUser() user: AuthUserContext,
    @Body() body: UnsubscribeNotificationRequest,
  ): Promise<void> {
    await this.notificationsService.unsubscribe(user.id, body.subscriptionId);
  }

  @Delete("subscriptions/:id")
  @HttpCode(204)
  async unsubscribeById(
    @CurrentUser() user: AuthUserContext,
    @Param("id") subscriptionId: string,
  ): Promise<void> {
    await this.notificationsService.unsubscribe(user.id, subscriptionId);
  }
}
