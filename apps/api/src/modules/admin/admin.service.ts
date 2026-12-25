import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { ApiEnv } from "@krikbuzz/config";
import {
  executeAuditedSimulatorStep,
  getPushDeliveryMetrics,
  inspectAdminMatch,
  listAdminAccounts,
  listAdminAuditLogs,
  listAdminModerationReports,
  resolveAdminModerationReport,
  setAdminPostingRestriction,
} from "@krikbuzz/database";
import { createRedisClient } from "@krikbuzz/redis";
import { AppApiException } from "../../common/exceptions/api.exception";
import { API_ENV_TOKEN } from "../../config/app-config.tokens";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class AdminService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
  ) {}

  getReports(status?: string, limit?: number) {
    return listAdminModerationReports(status, limit);
  }

  async resolveReport(params: {
    reportId: string;
    actorId: string;
    action: "resolve" | "dismiss" | "remove_message";
    reason: string;
    requestId: string;
  }) {
    try {
      return await resolveAdminModerationReport(params);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "REPORT_NOT_FOUND") {
        throw new AppApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Report not found.");
      }
      if (msg === "REPORT_ALREADY_RESOLVED") {
        throw new AppApiException(
          HttpStatus.CONFLICT,
          "STALE_CYCLE",
          "Report has already been resolved by an administrator.",
        );
      }
      throw err;
    }
  }

  getUsers(query?: string, limit?: number) {
    return listAdminAccounts(query, limit);
  }

  restrictUser(params: {
    targetUserId: string;
    actorId: string;
    durationMinutes: number | null;
    reason: string;
    requestId: string;
  }) {
    return setAdminPostingRestriction(params);
  }

  async getMatchInspection(matchId: string) {
    const info = await inspectAdminMatch(matchId);
    if (!info) {
      throw new AppApiException(HttpStatus.NOT_FOUND, "MATCH_NOT_FOUND", "Match not found.");
    }
    return info;
  }

  async stepSimulator(params: {
    matchId: string;
    commandId: string;
    expectedCycleId?: number;
    expectedSeq?: number;
    reason: string;
    actorId: string;
    requestId: string;
  }) {
    try {
      return await executeAuditedSimulatorStep(params);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "MATCH_NOT_FOUND") {
        throw new AppApiException(HttpStatus.NOT_FOUND, "MATCH_NOT_FOUND", "Match not found.");
      }
      if (msg.startsWith("STALE_EXPECTED_")) {
        throw new AppApiException(
          HttpStatus.CONFLICT,
          "STALE_CYCLE",
          `Simulator state moved (${msg}). Refresh match state before stepping.`,
        );
      }
      throw err;
    }
  }

  getAuditLogs(limit?: number) {
    return listAdminAuditLogs(limit);
  }

  async getSystemDiagnostics() {
    const pgStart = Date.now();
    let pgOk = false;
    try {
      await this.db.prisma.$queryRaw`SELECT 1`;
      pgOk = true;
    } catch {
      pgOk = false;
    }
    const pgLatencyMs = Date.now() - pgStart;

    let redisOk = false;
    let redisLatencyMs: number | null = null;
    const redisStart = Date.now();
    const redis = createRedisClient({ url: this.env.REDIS_URL, lazyConnect: true });
    try {
      await redis.connect();
      const pong = await redis.ping();
      redisOk = pong === "PONG";
      redisLatencyMs = Date.now() - redisStart;
    } catch {
      redisOk = false;
    } finally {
      await redis.quit().catch(() => {});
    }

    const [pendingRealtimeOutbox, pendingAiOutbox, pendingPushOutbox, pushMetrics] =
      await Promise.all([
        this.db.prisma.outboxEvent.count({
          where: { destination: "realtime", published_at: null },
        }),
        this.db.prisma.outboxEvent.count({
          where: { destination: "ai", published_at: null },
        }),
        this.db.prisma.outboxEvent.count({
          where: { destination: "push", published_at: null },
        }),
        getPushDeliveryMetrics(),
      ]);

    return {
      instanceId: this.env.INSTANCE_ID,
      nodeEnv: this.env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      measuredAt: new Date().toISOString(),
      dependencies: {
        postgres: { ok: pgOk, latencyMs: pgLatencyMs },
        redis: { ok: redisOk, latencyMs: redisLatencyMs },
        aiProviderConfigured: Boolean(this.env.GEMINI_API_KEY || this.env.GROQ_API_KEY),
        vapidConfigured: Boolean(this.env.VAPID_PUBLIC_KEY && this.env.VAPID_PRIVATE_KEY),
      },
      outbox: {
        realtimePending: pendingRealtimeOutbox,
        aiPending: pendingAiOutbox,
        pushPending: pendingPushOutbox,
      },
      push: pushMetrics,
    };
  }
}
