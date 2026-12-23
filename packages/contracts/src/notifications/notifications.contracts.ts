import { z } from "zod";
import { MatchIdSchema, SubscriptionIdSchema } from "../common/primitives";

export const WebPushKeysSchema = z
  .object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  })
  .strict();

export const PushSubscriptionPayloadSchema = z
  .object({
    endpoint: z.string().url().max(2048),
    keys: WebPushKeysSchema,
  })
  .strict();

export const SubscribeNotificationRequestSchema = z
  .object({
    matchId: MatchIdSchema,
    subscription: PushSubscriptionPayloadSchema,
  })
  .strict();
export type SubscribeNotificationRequest = z.infer<typeof SubscribeNotificationRequestSchema>;

export const SubscribeNotificationResponseSchema = z
  .object({
    subscriptionId: SubscriptionIdSchema,
    enabled: z.literal(true),
  })
  .strict();
export type SubscribeNotificationResponse = z.infer<typeof SubscribeNotificationResponseSchema>;

export const UnsubscribeNotificationRequestSchema = z
  .object({
    subscriptionId: SubscriptionIdSchema,
  })
  .strict();
export type UnsubscribeNotificationRequest = z.infer<typeof UnsubscribeNotificationRequestSchema>;
