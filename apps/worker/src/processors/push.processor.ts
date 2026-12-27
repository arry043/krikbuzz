import webpush from "web-push";
import {
  disableExpiredPushSubscription,
  getActivePushTargetsForMatch,
  isSubscriptionStillEnabled,
  reserveNotificationDelivery,
  updateNotificationDeliveryStatus,
} from "@krikbuzz/database";
import type { WicketPushJobPayload } from "../queues/push-queue";

const FRESHNESS_WINDOW_MS = Number(process.env.PUSH_FRESHNESS_WINDOW_MS || 5 * 60 * 1000);
const PUSH_TIMEOUT_MS = Number(process.env.PUSH_TIMEOUT_MS || 5000);

export interface PushSender {
  sendNotification: (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options?: { TTL?: number; timeout?: number; topic?: string },
  ) => Promise<{ statusCode: number }>;
}

export interface VapidRuntimeConfig {
  publicKey?: string;
  privateKey?: string;
  subject: string;
}

export function configureWebPush(vapid: VapidRuntimeConfig): boolean {
  if (!vapid.publicKey || !vapid.privateKey) {
    return false;
  }
  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  return true;
}

export async function processWicketPushJob(
  payload: WicketPushJobPayload,
  vapidConfigured: boolean,
  sender: PushSender = webpush,
): Promise<{
  status: "sent" | "skipped_stale" | "skipped_unconfigured" | "completed_partial";
  accepted: number;
  skippedOptOut: number;
  expired: number;
  failed: number;
}> {
  const occurredMs = Date.parse(payload.occurredAt);
  if (Number.isFinite(occurredMs) && Date.now() - occurredMs > FRESHNESS_WINDOW_MS) {
    return { status: "skipped_stale", accepted: 0, skippedOptOut: 0, expired: 0, failed: 0 };
  }

  if (!vapidConfigured) {
    return { status: "skipped_unconfigured", accepted: 0, skippedOptOut: 0, expired: 0, failed: 0 };
  }

  const notificationBody = `${payload.dismissedBatter} (${payload.dismissalKind}) · ${payload.score}`;
  const wirePayload = JSON.stringify({
    schemaVersion: 1,
    type: "wicket",
    eventId: payload.eventId,
    matchId: payload.matchId,
    cycleId: payload.cycleId,
    ballSeq: payload.ballSeq,
    title: "WICKET!",
    body: notificationBody,
    url: payload.url,
    occurredAt: payload.occurredAt,
  });

  let accepted = 0;
  let skippedOptOut = 0;
  let expired = 0;
  let failed = 0;
  let retry = false;
  let skip = 0;
  const batchSize = 100;

  while (true) {
    const targets = await getActivePushTargetsForMatch(payload.matchId, batchSize, skip);
    if (targets.length === 0) break;

    let removed = 0;
    for (const target of targets) {
      const stillEnabled = await isSubscriptionStillEnabled(target.subscriptionId);
      if (!stillEnabled) {
        skippedOptOut += 1;
        continue;
      }

      const reservation = await reserveNotificationDelivery(target.subscriptionId, payload.ballId);
      if (reservation.alreadyHandled) {
        continue;
      }

      try {
        await sender.sendNotification(
          { endpoint: target.endpoint, keys: target.keys },
          wirePayload,
          {
            TTL: 300,
            timeout: PUSH_TIMEOUT_MS,
            topic: `wicket-${payload.matchId}`.slice(0, 32),
          },
        );
        await updateNotificationDeliveryStatus(reservation.id, "accepted", true);
        accepted += 1;
      } catch (err) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode: unknown }).statusCode)
            : 0;

        if (statusCode === 404 || statusCode === 410) {
          await updateNotificationDeliveryStatus(reservation.id, "expired", true);
          await disableExpiredPushSubscription(target.subscriptionId);
          expired += 1;
          removed++;
        } else if (statusCode >= 400 && statusCode < 500 && statusCode !== 429) {
          await updateNotificationDeliveryStatus(reservation.id, "permanent_failure", true);
          failed += 1;
        } else {
          retry = true;
          await updateNotificationDeliveryStatus(reservation.id, "retryable_failure", true);
          failed += 1;
        }
      }
    }

    if (targets.length < batchSize) break;
    skip += batchSize - removed;
  }

  // BullMQ retries only rejected jobs. Terminal reservations are skipped on the next attempt.
  if (retry) throw new Error("Retry transient wicket push failures");
  return {
    status: failed > 0 && accepted === 0 ? "completed_partial" : "sent",
    accepted,
    skippedOptOut,
    expired,
    failed,
  };
}
