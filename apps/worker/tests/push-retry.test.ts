import { expect, it, vi } from "vitest";
import { processWicketPushJob } from "../src/processors/push.processor";

const status = new Map<string, string>();
vi.mock("@krikbuzz/database", () => ({
  getActivePushTargetsForMatch: async () =>
    ["ok", "busy", "gone"].map((subscriptionId) => ({ subscriptionId, endpoint: subscriptionId })),
  isSubscriptionStillEnabled: async () => true,
  reserveNotificationDelivery: async (id: string) => ({
    id,
    alreadyHandled: ["accepted", "expired"].includes(status.get(id) ?? ""),
  }),
  updateNotificationDeliveryStatus: async (id: string, value: string) => status.set(id, value),
  disableExpiredPushSubscription: vi.fn(),
}));

it("retries a transient provider failure without resending accepted or expired targets", async () => {
  const data = {
    schemaVersion: 1,
    type: "wicket",
    eventId: "event",
    matchId: "demo",
    cycleId: 1,
    ballId: "ball",
    ballSeq: 10,
    dismissedBatter: "Test",
    dismissalKind: "caught",
    score: "10/1",
    url: "/",
    occurredAt: new Date().toISOString(),
  } as const;
  const sendNotification = vi.fn(async ({ endpoint }: { endpoint: string }) => {
    if (endpoint === "gone") throw Object.assign(new Error(), { statusCode: 410 });
    if (endpoint === "busy" && !status.has(endpoint))
      throw Object.assign(new Error(), { statusCode: 503 });
    return { statusCode: 201 };
  });
  await expect(processWicketPushJob(data, true, { sendNotification })).rejects.toThrow(/retry/i);
  expect(status.get("busy")).toBe("retryable_failure");
  await expect(processWicketPushJob(data, true, { sendNotification })).resolves.toMatchObject({
    accepted: 1,
    failed: 0,
  });
  expect(sendNotification.mock.calls.map(([s]) => s.endpoint)).toEqual([
    "ok",
    "busy",
    "gone",
    "busy",
  ]);
});
