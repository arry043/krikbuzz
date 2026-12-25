import { Inject, Injectable } from "@nestjs/common";
import {
  disablePushSubscription,
  listUserPushSubscriptions,
  upsertPushSubscription,
  validatePushEndpointUrl,
  type PushSubscriptionInput,
} from "@krikbuzz/database";
import { AppApiException } from "../../common/exceptions/api.exception";
import { API_ENV_TOKEN } from "../../config/app-config.tokens";
import type { ApiEnv } from "@krikbuzz/config";

@Injectable()
export class NotificationsService {
  constructor(@Inject(API_ENV_TOKEN) private readonly env: ApiEnv) {}

  getPublicKey(): { configured: boolean; publicKey: string | null } {
    const key = this.env.VAPID_PUBLIC_KEY?.trim() || null;
    const priv = this.env.VAPID_PRIVATE_KEY?.trim() || null;
    const configured = Boolean(key && priv);
    return {
      configured,
      publicKey: configured ? key : null,
    };
  }

  async getStatus(userId: string, matchId?: string) {
    const subscriptions = await listUserPushSubscriptions(userId, matchId);
    const { configured, publicKey } = this.getPublicKey();
    return {
      configured,
      publicKey,
      subscriptions,
    };
  }

  async subscribe(params: {
    userId: string;
    matchId: string;
    subscription: PushSubscriptionInput;
  }): Promise<{ subscriptionId: string; enabled: true }> {
    const check = validatePushEndpointUrl(params.subscription.endpoint);
    if (!check.valid) {
      throw new AppApiException(400, "INVALID_BODY", check.reason ?? "Invalid push endpoint.");
    }

    return upsertPushSubscription(params);
  }

  async unsubscribe(userId: string, subscriptionId: string): Promise<void> {
    await disablePushSubscription({ userId, subscriptionId });
  }
}
