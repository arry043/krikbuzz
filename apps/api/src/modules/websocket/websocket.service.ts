import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import { Inject, Injectable, OnModuleDestroy } from "@nestjs/common";
import { WebSocket, WebSocketServer } from "ws";

import { parseAllowedOrigins, type ApiEnv } from "@krikbuzz/config";
import { ERROR_CODES, MatchIdSchema } from "@krikbuzz/contracts";
import { findBallsInRange, toSafeNumber } from "@krikbuzz/database";
import type { Logger } from "@krikbuzz/logger";
import { getMatchEventsChannel } from "@krikbuzz/realtime";
import { createRedisClient, type Redis } from "@krikbuzz/redis";

import { API_ENV_TOKEN, LOGGER_TOKEN } from "../../config/app-config.tokens";
import { DatabaseService } from "../database/database.service";

interface BufferedItem {
  raw: string;
  type: string;
  seq?: number;
}

interface ClientSession {
  ws: WebSocket;
  matchId: string;
  mode: "buffering" | "live";
  lastSentSeq: number;
  buffer: BufferedItem[];
  bufferBytes: number;
  isAlive: boolean;
}

const MAX_BUFFER_BYTES = 1_048_576; // 1 MiB
const HEARTBEAT_INTERVAL_MS = 15_000;

function writeUpgradeError(
  socket: Duplex,
  statusCode: number,
  statusText: string,
  code: string,
  message: string,
): void {
  const body = JSON.stringify({ statusCode, code, message });
  const headers = [
    `HTTP/1.1 ${statusCode} ${statusText}`,
    "Content-Type: application/json; charset=utf-8",
    `Content-Length: ${Buffer.byteLength(body)}`,
    "Connection: close",
    "",
    body,
  ].join("\r\n");
  socket.write(headers);
  socket.destroy();
}

@Injectable()
export class WebsocketService implements OnModuleDestroy {
  private readonly wss: WebSocketServer;
  private readonly redisSub: Redis;
  private readonly allowedOrigins: Set<string>;
  private readonly clientsByMatch = new Map<string, Set<ClientSession>>();
  private readonly subscribedChannels = new Set<string>();
  private readonly channelSubscribePromises = new Map<string, Promise<void>>();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private httpServer: HttpServer | null = null;

  constructor(
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
    @Inject(LOGGER_TOKEN) private readonly logger: Logger,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {
    this.wss = new WebSocketServer({ noServer: true });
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
    this.allowedOrigins = origins;

    this.redisSub.on("message", (channel, message) => {
      this.handleRedisMessage(channel, message);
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
      writeUpgradeError(socket, 400, "Bad Request", ERROR_CODES.INVALID_QUERY, "Malformed URL.");
      return;
    }

    if (parsedUrl.pathname !== "/ws") {
      // Ignore non-/ws upgrade requests (e.g. Next.js HMR if ever routed here)
      socket.destroy();
      return;
    }

    // Validate Origin header when provided by browser clients
    const origin = req.headers.origin;
    if (origin && !this.allowedOrigins.has(origin)) {
      writeUpgradeError(
        socket,
        403,
        "Forbidden",
        ERROR_CODES.FORBIDDEN,
        "Untrusted WebSocket origin.",
      );
      return;
    }

    // Validate matchId
    const matchIds = parsedUrl.searchParams.getAll("matchId");
    if (matchIds.length !== 1) {
      writeUpgradeError(
        socket,
        400,
        "Bad Request",
        ERROR_CODES.INVALID_QUERY,
        "Query parameter 'matchId' is required.",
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
      );
      return;
    }
    const matchId = matchIdParsed.data;

    // Validate strict 'since' cursor
    const sinceValues = parsedUrl.searchParams.getAll("since");
    let since = 0;
    if (sinceValues.length > 1) {
      writeUpgradeError(
        socket,
        400,
        "Bad Request",
        ERROR_CODES.INVALID_CURSOR,
        "Duplicate 'since' cursor parameter.",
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
        );
        return;
      }
      since = parsedNum;
    }

    // Check match existence and initial cursor bounds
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

  private async onClientConnected(ws: WebSocket, matchId: string, since: number): Promise<void> {
    const session: ClientSession = {
      ws,
      matchId,
      mode: "buffering",
      lastSentSeq: since,
      buffer: [],
      bufferBytes: 0,
      isAlive: true,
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
      this.removeClient(session);
    });

    ws.on("error", () => {
      this.removeClient(session);
    });

    try {
      // Capture authoritative high watermark H AFTER subscribing & registering buffer
      const state = await this.db.prisma.matchState.findUnique({
        where: { match_id: matchId },
        select: { last_seq: true },
      });
      const highWatermark = state ? state.last_seq : 0n;

      if (BigInt(since) < highWatermark) {
        const replayBalls = await findBallsInRange(this.db.prisma, {
          matchId,
          sinceSeq: BigInt(since),
          highWatermark,
        });

        for (const ball of replayBalls) {
          if (ws.readyState !== WebSocket.OPEN) return;
          if (ball.seq > session.lastSentSeq) {
            this.sendRaw(session, JSON.stringify(ball));
            session.lastSentSeq = ball.seq;
          }
        }
      }

      // Drain buffered live events in order, deduplicating and recovering any gap
      while (session.buffer.length > 0) {
        if (ws.readyState !== WebSocket.OPEN) return;
        const item = session.buffer.shift()!;
        session.bufferBytes = Math.max(0, session.bufferBytes - Buffer.byteLength(item.raw));

        if (item.type === "ball" && typeof item.seq === "number") {
          if (item.seq <= session.lastSentSeq) {
            continue;
          }
          if (item.seq > session.lastSentSeq + 1) {
            await this.recoverGap(session, item.seq - 1);
          }
          if (item.seq > session.lastSentSeq && ws.readyState === WebSocket.OPEN) {
            this.sendRaw(session, item.raw);
            session.lastSentSeq = item.seq;
          }
        } else {
          this.sendRaw(session, item.raw);
        }
      }

      if (ws.readyState === WebSocket.OPEN) {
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
    }
  }

  private async recoverGap(session: ClientSession, targetSeqInclusive: number): Promise<void> {
    if (targetSeqInclusive <= session.lastSentSeq) {
      return;
    }
    const missing = await findBallsInRange(this.db.prisma, {
      matchId: session.matchId,
      sinceSeq: BigInt(session.lastSentSeq),
      highWatermark: BigInt(targetSeqInclusive),
    });
    for (const ball of missing) {
      if (session.ws.readyState !== WebSocket.OPEN) return;
      if (ball.seq > session.lastSentSeq) {
        this.sendRaw(session, JSON.stringify(ball));
        session.lastSentSeq = ball.seq;
      }
    }
  }

  private handleRedisMessage(channel: string, raw: string): void {
    // Channel format: krikbuzz:<env>:match:<matchId>:events
    const parts = channel.split(":");
    const matchId = parts.length >= 5 ? parts[3] : undefined;
    if (!matchId) return;

    const clients = this.clientsByMatch.get(matchId);
    if (!clients || clients.size === 0) return;

    let parsedType = "unknown";
    let parsedSeq: number | undefined;
    try {
      const obj = JSON.parse(raw) as { type?: unknown; seq?: unknown };
      if (typeof obj.type === "string") parsedType = obj.type;
      if (typeof obj.seq === "number") parsedSeq = obj.seq;
    } catch {
      return;
    }

    for (const session of clients) {
      if (session.ws.readyState !== WebSocket.OPEN) continue;

      if (session.mode === "buffering") {
        const size = Buffer.byteLength(raw);
        if (session.bufferBytes + size > MAX_BUFFER_BYTES) {
          session.ws.close(1013, "Replay buffer overflow");
          this.removeClient(session);
          continue;
        }
        session.buffer.push({ raw, type: parsedType, seq: parsedSeq });
        session.bufferBytes += size;
        continue;
      }

      if (parsedType === "ball" && typeof parsedSeq === "number") {
        if (parsedSeq <= session.lastSentSeq) {
          continue;
        }
        if (parsedSeq > session.lastSentSeq + 1) {
          // Switch temporarily to buffering and recover gap asynchronously
          session.mode = "buffering";
          session.buffer.push({ raw, type: parsedType, seq: parsedSeq });
          session.bufferBytes += Buffer.byteLength(raw);
          void this.flushGapRecovery(session);
          continue;
        }
        session.lastSentSeq = parsedSeq;
        this.sendRaw(session, raw);
      } else {
        this.sendRaw(session, raw);
      }
    }
  }

  private async flushGapRecovery(session: ClientSession): Promise<void> {
    try {
      while (session.buffer.length > 0) {
        if (session.ws.readyState !== WebSocket.OPEN) return;
        const item = session.buffer.shift()!;
        session.bufferBytes = Math.max(0, session.bufferBytes - Buffer.byteLength(item.raw));
        if (item.type === "ball" && typeof item.seq === "number") {
          if (item.seq <= session.lastSentSeq) continue;
          if (item.seq > session.lastSentSeq + 1) {
            await this.recoverGap(session, item.seq - 1);
          }
          if (item.seq > session.lastSentSeq && session.ws.readyState === WebSocket.OPEN) {
            this.sendRaw(session, item.raw);
            session.lastSentSeq = item.seq;
          }
        } else {
          this.sendRaw(session, item.raw);
        }
      }
      session.mode = "live";
    } catch {
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.close(1011, "Gap recovery failed");
      }
    }
  }

  private sendRaw(session: ClientSession, raw: string): void {
    if (session.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    if (session.ws.bufferedAmount > MAX_BUFFER_BYTES) {
      session.ws.close(1013, "Slow consumer");
      this.removeClient(session);
      return;
    }
    session.ws.send(raw);
  }

  private runHeartbeat(): void {
    const timestamp = new Date().toISOString();
    for (const [matchId, clients] of this.clientsByMatch.entries()) {
      for (const session of clients) {
        if (!session.isAlive) {
          session.ws.terminate();
          this.removeClient(session);
          continue;
        }
        session.isAlive = false;
        if (session.ws.readyState === WebSocket.OPEN) {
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
    for (const clients of this.clientsByMatch.values()) {
      for (const session of clients) {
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
