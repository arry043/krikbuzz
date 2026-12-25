import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getSharedPrismaClient } from "../client";

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface SanitizedPushSubscription {
  subscriptionId: string;
  matchId: string;
  enabled: boolean;
  endpointHost: string;
  createdAt: string;
}

export interface ActivePushTarget {
  subscriptionId: string;
  userId: string;
  matchId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function isPrivateOrUnsafeHostname(hostname: string): boolean {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return true;
  }
  // IPv6 loopback / unique local / link-local
  if (
    host.includes(":") &&
    (host === "::1" ||
      host === "::" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80"))
  ) {
    return true;
  }
  // IPv4 literal checks
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

/**
 * SSRF-safe push endpoint validator. Rejects non-HTTPS, credentials in URL,
 * localhost, private IPv4/IPv6 ranges, and cloud metadata addresses.
 */
export function validatePushEndpointUrl(endpoint: string): {
  valid: boolean;
  reason?: string;
  host?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    return { valid: false, reason: "Invalid push endpoint URL" };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "Push endpoint must use HTTPS" };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: "Push endpoint must not embed credentials" };
  }
  if (isPrivateOrUnsafeHostname(parsed.hostname)) {
    return { valid: false, reason: "Push endpoint host is not permitted" };
  }

  return { valid: true, host: parsed.hostname };
}

export function hashPushEndpoint(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex");
}

export async function upsertPushSubscription(params: {
  userId: string;
  matchId: string;
  subscription: PushSubscriptionInput;
}): Promise<{ subscriptionId: string; enabled: true }> {
  const endpointCheck = validatePushEndpointUrl(params.subscription.endpoint);
  if (!endpointCheck.valid) {
    throw new Error(endpointCheck.reason ?? "Invalid push endpoint");
  }

  const endpointHash = hashPushEndpoint(params.subscription.endpoint);
  const serialized = JSON.stringify({
    endpoint: params.subscription.endpoint,
    keys: params.subscription.keys,
  });

  const prisma = getSharedPrismaClient();
  const existing = await prisma.pushSubscription.findUnique({
    where: {
      match_id_endpoint_hash: {
        match_id: params.matchId,
        endpoint_hash: endpointHash,
      },
    },
    select: { id: true },
  });

  if (existing) {
    const updated = await prisma.pushSubscription.update({
      where: { id: existing.id },
      data: {
        user_id: params.userId,
        encrypted_data: serialized,
        enabled: true,
      },
      select: { id: true },
    });
    return { subscriptionId: updated.id, enabled: true };
  }

  const created = await prisma.pushSubscription.create({
    data: {
      user_id: params.userId,
      match_id: params.matchId,
      endpoint_hash: endpointHash,
      encrypted_data: serialized,
      enabled: true,
    },
    select: { id: true },
  });

  return { subscriptionId: created.id, enabled: true };
}

export async function listUserPushSubscriptions(
  userId: string,
  matchId?: string,
): Promise<SanitizedPushSubscription[]> {
  const prisma = getSharedPrismaClient();
  const rows = await prisma.pushSubscription.findMany({
    where: {
      user_id: userId,
      ...(matchId ? { match_id: matchId } : {}),
    },
    orderBy: { created_at: "desc" },
    take: 25,
  });

  return rows.map((row) => {
    let endpointHost = "unknown";
    try {
      const parsed = JSON.parse(row.encrypted_data) as { endpoint?: string };
      if (parsed.endpoint) {
        endpointHost = new URL(parsed.endpoint).hostname;
      }
    } catch {
      endpointHost = "unknown";
    }
    return {
      subscriptionId: row.id,
      matchId: row.match_id,
      enabled: row.enabled,
      endpointHost,
      createdAt: row.created_at.toISOString(),
    };
  });
}

export async function disablePushSubscription(params: {
  userId: string;
  subscriptionId: string;
}): Promise<{ found: boolean }> {
  const prisma = getSharedPrismaClient();
  const existing = await prisma.pushSubscription.findFirst({
    where: {
      id: params.subscriptionId,
      user_id: params.userId,
    },
    select: { id: true, enabled: true },
  });

  if (!existing) {
    return { found: false };
  }

  if (existing.enabled) {
    await prisma.pushSubscription.update({
      where: { id: existing.id },
      data: { enabled: false },
    });
  }

  return { found: true };
}

export async function getActivePushTargetsForMatch(
  matchId: string,
  take = 200,
  skip = 0,
): Promise<ActivePushTarget[]> {
  const prisma = getSharedPrismaClient();
  const rows = await prisma.pushSubscription.findMany({
    where: {
      match_id: matchId,
      enabled: true,
    },
    orderBy: { created_at: "asc" },
    take,
    skip,
  });

  const targets: ActivePushTarget[] = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.encrypted_data) as PushSubscriptionInput;
      const check = validatePushEndpointUrl(parsed.endpoint);
      if (!check.valid) continue;
      targets.push({
        subscriptionId: row.id,
        userId: row.user_id,
        matchId: row.match_id,
        endpoint: parsed.endpoint,
        keys: parsed.keys,
      });
    } catch {
      continue;
    }
  }
  return targets;
}

export async function isSubscriptionStillEnabled(subscriptionId: string): Promise<boolean> {
  const prisma = getSharedPrismaClient();
  const row = await prisma.pushSubscription.findUnique({
    where: { id: subscriptionId },
    select: { enabled: true },
  });
  return Boolean(row?.enabled);
}

export async function reserveNotificationDelivery(
  subscriptionId: string,
  ballId: string,
): Promise<{ id: string; alreadyHandled: boolean }> {
  const prisma = getSharedPrismaClient();
  try {
    const created = await prisma.notificationDelivery.create({
      data: {
        subscription_id: subscriptionId,
        ball_id: ballId,
        status: "processing",
        attempts: 0,
      },
      select: { id: true },
    });
    return { id: created.id, alreadyHandled: false };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const existing = await prisma.notificationDelivery.findUnique({
        where: {
          subscription_id_ball_id: {
            subscription_id: subscriptionId,
            ball_id: ballId,
          },
        },
        select: { id: true, status: true },
      });
      if (!existing) {
        return { id: "", alreadyHandled: true };
      }
      if (
        existing.status === "accepted" ||
        existing.status === "permanent_failure" ||
        existing.status === "expired"
      ) {
        return { id: existing.id, alreadyHandled: true };
      }
      return { id: existing.id, alreadyHandled: false };
    }
    throw err;
  }
}

export async function updateNotificationDeliveryStatus(
  deliveryId: string,
  status: "accepted" | "retryable_failure" | "permanent_failure" | "expired" | "skipped_opt_out",
  incrementAttempts = true,
): Promise<void> {
  if (!deliveryId) return;
  const prisma = getSharedPrismaClient();
  await prisma.notificationDelivery.update({
    where: { id: deliveryId },
    data: {
      status,
      ...(incrementAttempts ? { attempts: { increment: 1 } } : {}),
      ...(status === "accepted" ? { sent_at: new Date() } : {}),
    },
  });
}

export async function disableExpiredPushSubscription(subscriptionId: string): Promise<void> {
  const prisma = getSharedPrismaClient();
  await prisma.pushSubscription.updateMany({
    where: { id: subscriptionId, enabled: true },
    data: { enabled: false },
  });
}

export async function getPushDeliveryMetrics(): Promise<{
  activeSubscriptions: number;
  disabledSubscriptions: number;
  deliveriesByStatus: Record<string, number>;
}> {
  const prisma = getSharedPrismaClient();
  const [activeCount, disabledCount, grouped] = await Promise.all([
    prisma.pushSubscription.count({ where: { enabled: true } }),
    prisma.pushSubscription.count({ where: { enabled: false } }),
    prisma.notificationDelivery.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const deliveriesByStatus: Record<string, number> = {};
  for (const row of grouped) {
    deliveriesByStatus[row.status] = row._count._all;
  }

  return {
    activeSubscriptions: activeCount,
    disabledSubscriptions: disabledCount,
    deliveriesByStatus,
  };
}
