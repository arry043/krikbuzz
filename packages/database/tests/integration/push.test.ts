import { describe, expect, it } from "vitest";
import {
  disableExpiredPushSubscription,
  disablePushSubscription,
  getPushDeliveryMetrics,
  getSharedPrismaClient,
  listUserPushSubscriptions,
  reserveNotificationDelivery,
  updateNotificationDeliveryStatus,
  upsertPushSubscription,
  validatePushEndpointUrl,
} from "../../src/index";

describe("PHASE-12 Push Subscription Security, Deduplication & Expiry (PUSH)", () => {
  it("rejects unsafe SSRF endpoints and non-HTTPS schemes", () => {
    expect(validatePushEndpointUrl("http://fcm.googleapis.com/fcm/send/abc").valid).toBe(false);
    expect(validatePushEndpointUrl("https://localhost/push").valid).toBe(false);
    expect(validatePushEndpointUrl("https://127.0.0.1/push").valid).toBe(false);
    expect(validatePushEndpointUrl("https://169.254.169.254/latest/meta-data").valid).toBe(false);
    expect(validatePushEndpointUrl("https://10.0.0.5/push").valid).toBe(false);
    expect(validatePushEndpointUrl("https://192.168.1.10/push").valid).toBe(false);
    expect(validatePushEndpointUrl("https://user:pass@fcm.googleapis.com/push").valid).toBe(false);

    const safe = validatePushEndpointUrl("https://fcm.googleapis.com/fcm/send/test-token-123");
    expect(safe.valid).toBe(true);
    expect(safe.host).toBe("fcm.googleapis.com");
  });

  it("enforces subscription uniqueness, ownership, delivery deduplication, and expiry cleanup", async () => {
    const prisma = getSharedPrismaClient();
    const email = `push-test-${Date.now()}@example.com`;
    const otherEmail = `push-other-${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: {
        email,
        password_hash: "$argon2id$v=19$m=19456,t=2,p=1$fakehash$fakehash",
        name: "Push Fan",
        role: "fan",
      },
    });
    const otherUser = await prisma.user.create({
      data: {
        email: otherEmail,
        password_hash: "$argon2id$v=19$m=19456,t=2,p=1$fakehash$fakehash",
        name: "Other Fan",
        role: "fan",
      },
    });

    const endpoint = `https://fcm.googleapis.com/fcm/send/${Date.now()}-${Math.random()}`;
    const sub1 = await upsertPushSubscription({
      userId: user.id,
      matchId: "demo",
      subscription: {
        endpoint,
        keys: {
          p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQ",
          auth: "tBHItJI5svbpez7KI4CCXg",
        },
      },
    });
    const sub2 = await upsertPushSubscription({
      userId: user.id,
      matchId: "demo",
      subscription: {
        endpoint,
        keys: {
          p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQ",
          auth: "tBHItJI5svbpez7KI4CCXg",
        },
      },
    });
    expect(sub1.subscriptionId).toBe(sub2.subscriptionId);

    const listed = await listUserPushSubscriptions(user.id, "demo");
    expect(listed.length).toBe(1);
    expect(listed[0]?.endpointHost).toBe("fcm.googleapis.com");
    expect(JSON.stringify(listed[0])).not.toContain("tBHItJI5svbpez7KI4CCXg");

    // Other user cannot disable user's subscription
    const wrongOwner = await disablePushSubscription({
      userId: otherUser.id,
      subscriptionId: sub1.subscriptionId,
    });
    expect(wrongOwner.found).toBe(false);

    // Pick latest ball in DB for deduplication test
    const latestBall = await prisma.ball.findFirst({ orderBy: { seq: "desc" } });
    if (latestBall) {
      const firstReservation = await reserveNotificationDelivery(
        sub1.subscriptionId,
        latestBall.id,
      );
      expect(firstReservation.alreadyHandled).toBe(false);
      await updateNotificationDeliveryStatus(firstReservation.id, "accepted", true);

      const dupReservation = await reserveNotificationDelivery(sub1.subscriptionId, latestBall.id);
      expect(dupReservation.alreadyHandled).toBe(true);
    }

    await disableExpiredPushSubscription(sub1.subscriptionId);
    const afterExpire = await listUserPushSubscriptions(user.id, "demo");
    expect(afterExpire[0]?.enabled).toBe(false);

    const metrics = await getPushDeliveryMetrics();
    expect(typeof metrics.activeSubscriptions).toBe("number");

    await prisma.notificationDelivery.deleteMany({
      where: { subscription_id: sub1.subscriptionId },
    });
    await prisma.pushSubscription.deleteMany({ where: { id: sub1.subscriptionId } });
    await prisma.user.deleteMany({ where: { id: { in: [user.id, otherUser.id] } } });
  });
});
