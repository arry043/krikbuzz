import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import { Inject, Injectable, OnModuleDestroy } from "@nestjs/common";
import { WebSocket, WebSocketServer } from "ws";

import { parseAllowedOrigins, type ApiEnv } from "@krikbuzz/config";
import { ERROR_CODES, MatchIdSchema } from "@krikbuzz/contracts";
import { findBallsInRange, toSafeNumber } from "@krikbuzz/database";
import type { Logger } from "@krikbuzz/logger";
import {
  decodeRealtimeEnvelope,
  getMatchEventsChannel,
  parseMatchIdFromEventsChannel,
} from "@krikbuzz/realtime";
import { createRedisClient, type Redis } from "@krikbuzz/redis";

import { API_ENV_TOKEN, LOGGER_TOKEN } from "../../config/app-config.tokens";
import { DatabaseService } from "../database/database.service";

interface BufferedItem {
  raw: string;
  type: string;
  seq?: number;
}

type SessionMode = "buffering" | "live" | "closing";

interface ClientSession {
  ws: WebSocket;
  matchId: string;
  mode: SessionMode;
  lastSentSeq: number;
  buffer: BufferedItem[];
  bufferBytes: number;
  isAlive: boolean;
  draining: boolean;
  connectedAt: number;
}

const REPLAY_BATCH_SIZE = 250;
const HIGH_WATERMARK_BYTES = 262_144; // 256 KiB
const MAX_BUFFER_BYTES = 1_048_576; // 1 MiB
const HEARTBEAT_INTERVAL_MS = 15_000;
const WATERMARK_POLL_INTERVAL_MS = Number(process.env.WS_WATERMARK_POLL_MS || 400);

function writeUpgradeError(
  socket: Duplex,
  statusCode: number,
  statusText: string,
  code: string,
  message: string,
  instanceId: string,
): void {
  const body = JSON.stringify({ statusCode, code, message });
  const headers = [
    `HTTP/1.1 ${statusCode} ${statusText}`,
    "Content-Type: application/json; charset=utf-8",
    `X-Instance-Id: ${instanceId}`,
    `Content-Length: ${Buffer.byteLength(body)}`,
    "Connection: close",
    "",
    body,
  ].join("\r\n");
  socket.write(headers);
  socket.destroy();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class WebsocketService implements OnModuleDestroy {
  private readonly wss: WebSocketServer;
  private readonly redisSub: Redis;
  private readonly allowedOrigins: Set<string>;
  private readonly clientsByMatch = new Map<string, Set<ClientSession>>();
  private readonly subscribedChannels = new Set<string>();
  private readonly channelSubscribePromises = new Map<string, Promise<void>>();
  private readonly lastReceivedSeqByMatch = new Map<string, number>();
  private readonly lastDispatchedSeqByMatch = new Map<string, number>();
  private readonly dbWatermarkByMatch = new Map<string, number>();

  private heartbeatTimer: NodeJS.Timeout | null = null;
  private watermarkTimer: NodeJS.Timeout | null = null;
  private watermarkPollInFlight = false;
  private httpServer: HttpServer | null = null;
  private hasConnectedRedisOnce = false;

  // Per-hub observability counters
  private replayRequests = 0;
  private replayedDeliveries = 0;
  private recoveryReads = 0;
  private missingSequencesRecovered = 0;
  private duplicatesSuppressed = 0;
  private slowClientDisconnects = 0;
  private heartbeatTimeouts = 0;
  private redisReconnects = 0;
  private malformedEvents = 0;

  constructor(
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
    @Inject(LOGGER_TOKEN) private readonly logger: Logger,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on("headers", (headers) => {
      headers.push(`X-Instance-Id: ${this.env.INSTANCE_ID}`);
    });

    this.redisSub = createRedisClient({
      url: env.REDIS_URL,
      connectTimeoutMs: 2000,
      lazyConnect: true,
    });

    const origins = new Set(parseAllowedOrigins(env.APP_ORIGIN));
    try {
      origins.add(new URL(env.APP_URL).origin);
    } catch {
      // Ignore invalid APP_URL
    }
    if (env.NODE_ENV !== "production") {
      for (const o of Array.from(origins)) {
        if (o.includes("://localhost")) {
          origins.add(o.replace("://localhost", "://127.0.0.1"));
        } else if (o.includes("://127.0.0.1")) {
          origins.add(o.replace("://127.0.0.1", "://localhost"));
        }
      }
    }
    this.allowedOrigins = origins;

    this.redisSub.on("message", (channel, message) => {
      this.handleRedisMessage(channel, message);
    });

    this.redisSub.on("ready", () => {
      if (this.hasConnectedRedisOnce) {
        this.redisReconnects += 1;
        this.logger.info("Redis subscriber reconnected; restoring match subscriptions", {
          instanceId: this.env.INSTANCE_ID,
          channels: this.subscribedChannels.size,
        });
        for (const channel of this.subscribedChannels) {
          void this.redisSub.subscribe(channel).catch(() => {});
        }
      }
      this.hasConnectedRedisOnce = true;
    });
  }

  attachToServer(server: HttpServer): void {
    if (this.httpServer === server) {
      return;
    }
    this.httpServer = server;

    server.on("upgrade", (req, socket, head) => {
      void this.handleUpgrade(req, socket, head);
    });

    this.heartbeatTimer = setInterval(() => {
      this.runHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    if (WATERMARK_POLL_INTERVAL_MS > 0) {
      this.watermarkTimer = setInterval(() => {
        void this.pollPrimaryWatermarks();
      }, WATERMARK_POLL_INTERVAL_MS);
    }
  }

  getConnectionStats() {
    let totalConnections = 0;
    const byMatch: Record<string, number> = {};
    for (const [matchId, clients] of this.clientsByMatch.entries()) {
      byMatch[matchId] = clients.size;
      totalConnections += clients.size;
    }
    return {
      instanceId: this.env.INSTANCE_ID,
      totalConnections,
      byMatch,
    };
  }

  getDiagnostics() {
    const conn = this.getConnectionStats();
    let outboundBufferedBytes = 0;
    for (const clients of this.clientsByMatch.values()) {
      for (const session of clients) {
        outboundBufferedBytes += session.ws.bufferedAmount + session.bufferBytes;
      }
    }
    const mem = process.memoryUsage();
    return {
      instanceId: this.env.INSTANCE_ID,
      activeConnections: conn.totalConnections,
      activeMatches: conn.byMatch,
      redisStatus: this.redisSub.status,
      subscribedChannels: Array.from(this.subscribedChannels),
      lastReceivedSeqByMatch: Object.fromEntries(this.lastReceivedSeqByMatch),
      lastDispatchedSeqByMatch: Object.fromEntries(this.lastDispatchedSeqByMatch),
      dbWatermarkByMatch: Object.fromEntries(this.dbWatermarkByMatch),
      counters: {
        replayRequests: this.replayRequests,
        replayedDeliveries: this.replayedDeliveries,
        recoveryReads: this.recoveryReads,
        missingSequencesRecovered: this.missingSequencesRecovered,
        duplicatesSuppressed: this.duplicatesSuppressed,
        slowClientDisconnects: this.slowClientDisconnects,
        heartbeatTimeouts: this.heartbeatTimeouts,
        redisReconnects: this.redisReconnects,
        malformedEvents: this.malformedEvents,
      },
      outboundBufferedBytes,
      memoryBytes: {
        rss: mem.rss,
        heapUsed: mem.heapUsed,
      },
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  /**
   * Exposed for controlled fault tests (e.g. simulating a missed Redis publication)
   * without waiting for a live Redis drop.
   */
  injectTestRedisMessage(channel: string, raw: string): void {
    this.handleRedisMessage(channel, raw);
  }

  async triggerWatermarkReconciliationForTest(): Promise<void> {
    await this.pollPrimaryWatermarks();
  }

  private async ensureChannelSubscribed(matchId: string): Promise<void> {
    const channel = getMatchEventsChannel(this.env.NODE_ENV, matchId);
    if (this.subscribedChannels.has(channel)) {
      return;
    }

    const existingPromise = this.channelSubscribePromises.get(channel);
    if (existingPromise) {
      await existingPromise;
      return;
    }

    const subPromise = (async () => {
      if (
        this.redisSub.status === "wait" ||
        this.redisSub.status === "close" ||
        this.redisSub.status === "end"
      ) {
        await this.redisSub.connect();
      }
      await this.redisSub.subscribe(channel);
      this.subscribedChannels.add(channel);
    })();

    this.channelSubscribePromises.set(channel, subPromise);
    try {
      await subPromise;
    } finally {
      this.channelSubscribePromises.delete(channel);
    }
  }

  private async handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    const rawUrl = req.url ?? "/";
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, "http://localhost");
    } catch {
      writeUpgradeError(
        socket,
        400,
        "Bad Request",
        ERROR_CODES.INVALID_QUERY,
        "Malformed URL.",
        this.env.INSTANCE_ID,
      );
      return;
    }

    if (parsedUrl.pathname !== "/ws") {
      socket.destroy();
      return;
    }

    const origin = req.headers.origin;
    if (origin && !this.allowedOrigins.has(origin)) {
      writeUpgradeError(
        socket,
        403,
        "Forbidden",
        ERROR_CODES.FORBIDDEN,
        "Untrusted WebSocket origin.",
        this.env.INSTANCE_ID,
      );
      return;
    }

    const matchIds = parsedUrl.searchParams.getAll("matchId");
    if (matchIds.length !== 1) {
      writeUpgradeError(
        socket,
        400,
        "Bad Request",
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'matchId' is required.",
        this.env.INSTANCE_ID,
      );
      return;
    }
    const matchIdParsed = MatchIdSchema.safeParse(matchIds[0]);
    if (!matchIdParsed.success) {
      writeUpgradeError(
        socket,
        400,
        "Bad Request",
        ERROR_CODES.INVALID_QUERY,
        "Invalid 'matchId' parameter.",
        this.env.INSTANCE_ID,
      );
      return;
    }
    const matchId = matchIdParsed.data;

    const sinceValues = parsedUrl.searchParams.getAll("since");
    let since = 0;
    if (sinceValues.length > 1) {
      writeUpgradeError(
        socket,
        400,
        "Bad Request",
        ERROR_CODES.INVALID_CURSOR,
        "Duplicate 'since' cursor parameter.",
        this.env.INSTANCE_ID,
      );
      return;
    }
    if (sinceValues.length === 1) {
      const rawSince = sinceValues[0]!;
      if (!/^(0|[1-9]\d*)$/.test(rawSince.trim())) {
        writeUpgradeError(
          socket,
          400,
          "Bad Request",
          ERROR_CODES.INVALID_CURSOR,
          "Query parameter 'since' must be a nonnegative decimal integer.",
          this.env.INSTANCE_ID,
        );
        return;
      }
      const parsedNum = Number(rawSince.trim());
      if (!Number.isSafeInteger(parsedNum) || parsedNum < 0) {
        writeUpgradeError(
          socket,
          400,
          "Bad Request",
          ERROR_CODES.INVALID_CURSOR,
          "Query parameter 'since' exceeds safe integer range.",
          this.env.INSTANCE_ID,
        );
        return;
      }
      since = parsedNum;
    }

    const state = await this.db.prisma.matchState.findUnique({
      where: { match_id: matchId },
      select: { last_seq: true },
    });

    if (!state) {
      writeUpgradeError(
        socket,
        404,
        "Not Found",
        ERROR_CODES.MATCH_NOT_FOUND,
        `Match '${matchId}' was not found.`,
        this.env.INSTANCE_ID,
      );
      return;
    }

    const initialLastSeq = toSafeNumber(state.last_seq, "last_seq");
    if (since > initialLastSeq) {
      writeUpgradeError(
        socket,
        409,
        "Conflict",
        ERROR_CODES.CURSOR_AHEAD,
        "Cursor is ahead of committed match sequence.",
        this.env.INSTANCE_ID,
      );
      return;
    }

    // Subscribe to Redis channel BEFORE capturing replay watermark H
    try {
      await this.ensureChannelSubscribed(matchId);
    } catch (err) {
      this.logger.warn("Redis subscribe failed during WS upgrade; proceeding with DB replay", {
        matchId,
        error: err instanceof Error ? err.name : "RedisError",
      });
    }

    this.wss.handleUpgrade(req, socket, head, (ws) => {
      void this.onClientConnected(ws, matchId, since);
    });
  }

  private isClosed(session: ClientSession): boolean {
    return session.mode === "closing" || session.ws.readyState !== WebSocket.OPEN;
  }

  private async onClientConnected(ws: WebSocket, matchId: string, since: number): Promise<void> {
    this.replayRequests += 1;
    const session: ClientSession = {
      ws,
      matchId,
      mode: "buffering",
      lastSentSeq: since,
      buffer: [],
      bufferBytes: 0,
      isAlive: true,
      draining: false,
      connectedAt: Date.now(),
    };

    let set = this.clientsByMatch.get(matchId);
    if (!set) {
      set = new Set();
      this.clientsByMatch.set(matchId, set);
    }
    set.add(session);

    ws.on("pong", () => {
      session.isAlive = true;
    });

    ws.on("close", () => {
      session.mode = "closing";
      this.removeClient(session);
    });

    ws.on("error", () => {
      session.mode = "closing";
      this.removeClient(session);
    });

    try {
      // Capture authoritative high watermark H AFTER subscribing & registering buffer
      const state = await this.db.prisma.matchState.findUnique({
        where: { match_id: matchId },
        select: { last_seq: true },
      });
      const highWatermark = state ? state.last_seq : 0n;
      const highWatermarkNum = toSafeNumber(highWatermark, "last_seq");
      this.dbWatermarkByMatch.set(matchId, highWatermarkNum);

      // Replay in bounded batches so large histories never exhaust memory
      let cursor = BigInt(since);
      while (cursor < highWatermark && !this.isClosed(session)) {
        if (ws.bufferedAmount > HIGH_WATERMARK_BYTES) {
          await sleep(15);
          if (ws.bufferedAmount > MAX_BUFFER_BYTES) {
            this.slowClientDisconnects += 1;
            ws.close(1013, "Slow consumer during replay");
            this.removeClient(session);
            return;
          }
        }

        const batchEnd =
          cursor + BigInt(REPLAY_BATCH_SIZE) < highWatermark
            ? cursor + BigInt(REPLAY_BATCH_SIZE)
            : highWatermark;

        const replayBalls = await findBallsInRange(this.db.prisma, {
          matchId,
          sinceSeq: cursor,
          highWatermark: batchEnd,
        });

        for (const ball of replayBalls) {
          if (this.isClosed(session)) return;
          if (ball.seq > session.lastSentSeq) {
            if (!this.sendRaw(session, JSON.stringify(ball))) return;
            session.lastSentSeq = ball.seq;
            this.replayedDeliveries += 1;
            this.recordDispatchedSeq(matchId, ball.seq);
          }
        }
        cursor = batchEnd;
      }

      // Drain buffered live events in ascending seq order, recovering any gaps
      await this.drainSessionBuffer(session);

      if (!this.isClosed(session) && session.mode === "buffering") {
        this.sendRaw(
          session,
          JSON.stringify({
            type: "sync_complete",
            matchId,
            lastSeq: session.lastSentSeq,
          }),
        );
        session.mode = "live";
      }
    } catch (err) {
      this.logger.warn("WebSocket replay failed", {
        matchId,
        since,
        error: err instanceof Error ? err.name : "ReplayError",
      });
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, "Replay failed");
      }
      this.removeClient(session);
    }
  }

  private async drainSessionBuffer(session: ClientSession): Promise<void> {
    if (session.draining) return;
    session.draining = true;
    try {
      while (
        session.buffer.length > 0 &&
        session.ws.readyState === WebSocket.OPEN &&
        session.mode !== "closing"
      ) {
        // Keep ball items ordered ascending by seq while preserving non-ball order
        session.buffer.sort((a, b) => {
          if (typeof a.seq === "number" && typeof b.seq === "number") return a.seq - b.seq;
          if (typeof a.seq === "number") return -1;
          if (typeof b.seq === "number") return 1;
          return 0;
        });

        const item = session.buffer.shift()!;
        session.bufferBytes = Math.max(0, session.bufferBytes - Buffer.byteLength(item.raw));

        if (item.type === "ball" && typeof item.seq === "number") {
          if (item.seq <= session.lastSentSeq) {
            this.duplicatesSuppressed += 1;
            continue;
          }
          if (item.seq > session.lastSentSeq + 1) {
            await this.recoverGap(session, item.seq - 1);
          }
          if (item.seq > session.lastSentSeq && !this.isClosed(session)) {
            if (!this.sendRaw(session, item.raw)) return;
            session.lastSentSeq = item.seq;
            this.recordDispatchedSeq(session.matchId, item.seq);
          }
        } else {
          if (!this.sendRaw(session, item.raw)) return;
        }
      }
    } finally {
      session.draining = false;
    }
  }

  private async recoverGap(session: ClientSession, targetSeqInclusive: number): Promise<void> {
    if (targetSeqInclusive <= session.lastSentSeq) {
      return;
    }
    this.recoveryReads += 1;
    const missing = await findBallsInRange(this.db.prisma, {
      matchId: session.matchId,
      sinceSeq: BigInt(session.lastSentSeq),
      highWatermark: BigInt(targetSeqInclusive),
    });
    for (const ball of missing) {
      if (session.ws.readyState !== WebSocket.OPEN || session.mode === "closing") return;
      if (ball.seq > session.lastSentSeq) {
        if (!this.sendRaw(session, JSON.stringify(ball))) return;
        session.lastSentSeq = ball.seq;
        this.missingSequencesRecovered += 1;
        this.recordDispatchedSeq(session.matchId, ball.seq);
      }
    }
  }

  private recordDispatchedSeq(matchId: string, seq: number): void {
    const prev = this.lastDispatchedSeqByMatch.get(matchId) ?? 0;
    if (seq > prev) {
      this.lastDispatchedSeqByMatch.set(matchId, seq);
    }
  }

  private handleRedisMessage(channel: string, raw: string): void {
    const matchId = parseMatchIdFromEventsChannel(channel);
    if (!matchId) return;

    const envelope = decodeRealtimeEnvelope(raw);
    if (!envelope) {
      this.malformedEvents += 1;
      return;
    }

    if (envelope.type === "ball" && typeof envelope.seq === "number") {
      const prevRx = this.lastReceivedSeqByMatch.get(matchId) ?? 0;
      if (envelope.seq > prevRx) {
        this.lastReceivedSeqByMatch.set(matchId, envelope.seq);
      }
    }

    const clients = this.clientsByMatch.get(matchId);
    if (!clients || clients.size === 0) return;

    for (const session of clients) {
      if (session.ws.readyState !== WebSocket.OPEN || session.mode === "closing") continue;

      if (session.mode === "buffering") {
        const size = Buffer.byteLength(raw);
        if (session.bufferBytes + size > MAX_BUFFER_BYTES) {
          this.slowClientDisconnects += 1;
          session.mode = "closing";
          session.ws.close(1013, "Replay buffer overflow");
          this.removeClient(session);
          continue;
        }
        session.buffer.push({ raw, type: envelope.type, seq: envelope.seq });
        session.bufferBytes += size;
        continue;
      }

      if (envelope.type === "ball" && typeof envelope.seq === "number") {
        if (envelope.seq <= session.lastSentSeq) {
          this.duplicatesSuppressed += 1;
          continue;
        }
        if (envelope.seq > session.lastSentSeq + 1) {
          session.mode = "buffering";
          session.buffer.push({ raw, type: envelope.type, seq: envelope.seq });
          session.bufferBytes += Buffer.byteLength(raw);
          void this.flushGapRecovery(session);
          continue;
        }
        if (this.sendRaw(session, raw)) {
          session.lastSentSeq = envelope.seq;
          this.recordDispatchedSeq(matchId, envelope.seq);
        }
      } else {
        this.sendRaw(session, raw);
      }
    }
  }

  private async flushGapRecovery(session: ClientSession): Promise<void> {
    try {
      await this.drainSessionBuffer(session);
      if (session.ws.readyState === WebSocket.OPEN && session.mode === "buffering") {
        session.mode = "live";
      }
    } catch {
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.close(1011, "Gap recovery failed");
      }
      this.removeClient(session);
    }
  }

  /**
   * Authoritative PostgreSQL watermark polling for active matches.
   * Recovers missed Redis publications even when no subsequent delivery arrives.
   */
  private async pollPrimaryWatermarks(): Promise<void> {
    if (this.watermarkPollInFlight || this.clientsByMatch.size === 0) {
      return;
    }
    this.watermarkPollInFlight = true;
    try {
      const activeMatchIds = Array.from(this.clientsByMatch.keys());
      const states = await this.db.prisma.matchState.findMany({
        where: { match_id: { in: activeMatchIds } },
        select: { match_id: true, last_seq: true },
      });

      for (const row of states) {
        const matchId = row.match_id;
        const dbLastSeq = toSafeNumber(row.last_seq, "last_seq");
        this.dbWatermarkByMatch.set(matchId, dbLastSeq);

        const clients = this.clientsByMatch.get(matchId);
        if (!clients || clients.size === 0) continue;

        let minLiveLagSeq = dbLastSeq;
        for (const session of clients) {
          if (session.mode === "live" && session.lastSentSeq < minLiveLagSeq) {
            minLiveLagSeq = session.lastSentSeq;
          }
        }

        if (minLiveLagSeq >= dbLastSeq) {
          continue;
        }

        // Fetch missing range once per match per poll tick and fan out to lagging live clients
        this.recoveryReads += 1;
        const missingBalls = await findBallsInRange(this.db.prisma, {
          matchId,
          sinceSeq: BigInt(minLiveLagSeq),
          highWatermark: row.last_seq,
        });

        for (const ball of missingBalls) {
          const raw = JSON.stringify(ball);
          for (const session of clients) {
            if (session.mode !== "live" || session.ws.readyState !== WebSocket.OPEN) continue;
            if (ball.seq <= session.lastSentSeq) continue;
            if (ball.seq > session.lastSentSeq + 1) {
              // Fall back to ordered gap recovery if a larger gap exists
              session.mode = "buffering";
              session.buffer.push({ raw, type: "ball", seq: ball.seq });
              session.bufferBytes += Buffer.byteLength(raw);
              void this.flushGapRecovery(session);
              continue;
            }
            if (this.sendRaw(session, raw)) {
              session.lastSentSeq = ball.seq;
              this.missingSequencesRecovered += 1;
              this.recordDispatchedSeq(matchId, ball.seq);
            }
          }
        }
      }
    } catch (err) {
      this.logger.warn("Watermark reconciliation poll error", {
        error: err instanceof Error ? err.name : "WatermarkError",
      });
    } finally {
      this.watermarkPollInFlight = false;
    }
  }

  private sendRaw(session: ClientSession, raw: string): boolean {
    if (session.ws.readyState !== WebSocket.OPEN || session.mode === "closing") {
      return false;
    }
    if (session.ws.bufferedAmount > MAX_BUFFER_BYTES) {
      this.slowClientDisconnects += 1;
      session.mode = "closing";
      session.ws.close(1013, "Slow consumer");
      this.removeClient(session);
      return false;
    }
    session.ws.send(raw);
    return true;
  }

  private runHeartbeat(): void {
    const timestamp = new Date().toISOString();
    for (const [matchId, clients] of this.clientsByMatch.entries()) {
      for (const session of clients) {
        if (!session.isAlive) {
          this.heartbeatTimeouts += 1;
          session.mode = "closing";
          session.ws.terminate();
          this.removeClient(session);
          continue;
        }
        session.isAlive = false;
        if (session.ws.readyState === WebSocket.OPEN && session.mode !== "closing") {
          session.ws.ping();
          if (session.mode === "live") {
            this.sendRaw(
              session,
              JSON.stringify({
                type: "heartbeat",
                matchId,
                lastSeq: session.lastSentSeq,
                timestamp,
              }),
            );
          }
        }
      }
    }
  }

  private removeClient(session: ClientSession): void {
    const set = this.clientsByMatch.get(session.matchId);
    if (set) {
      set.delete(session);
      if (set.size === 0) {
        this.clientsByMatch.delete(session.matchId);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.watermarkTimer) {
      clearInterval(this.watermarkTimer);
      this.watermarkTimer = null;
    }
    for (const clients of this.clientsByMatch.values()) {
      for (const session of clients) {
        session.mode = "closing";
        if (session.ws.readyState === WebSocket.OPEN) {
          session.ws.close(1012, "Service restarting");
        }
      }
    }
    this.clientsByMatch.clear();
    await new Promise<void>((resolve) => {
      this.wss.close(() => resolve());
    });
    await this.redisSub.quit().catch(() => {});
  }
}
