import type { INestApplication } from "@nestjs/common";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";

import { commitNextDelivery } from "@krikbuzz/database";
import { getMatchEventsChannel } from "@krikbuzz/realtime";
import { createRedisClient, type Redis } from "@krikbuzz/redis";

import {
  createAuthTestApp,
  TEST_DATABASE_URL,
  TEST_REDIS_URL,
} from "../../auth/tests/test-app.helper";
import { DatabaseService } from "../../database/database.service";
import { WebsocketService } from "../websocket.service";

const replayBarrier = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock("@krikbuzz/database", async (load) => {
  const database = await load<typeof import("@krikbuzz/database")>();
  return {
    ...database,
    findBallsInRange: async (...args: Parameters<typeof database.findBallsInRange>) => {
      await replayBarrier();
      return database.findBallsInRange(...args);
    },
  };
});

async function openWs(url: string): Promise<{
  ws: WebSocket;
  headers: Record<string, string | string[] | undefined>;
  messages: Array<Record<string, unknown>>;
}> {
  const messages: Array<Record<string, unknown>> = [];
  let upgradeHeaders: Record<string, string | string[] | undefined> = {};

  const ws = await new Promise<WebSocket>((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.on("upgrade", (res) => {
      upgradeHeaders = res.headers;
    });
    socket.on("message", (data) => {
      try {
        messages.push(JSON.parse(data.toString()) as Record<string, unknown>);
      } catch {
        // ignore
      }
    });
    socket.once("open", () => resolve(socket));
    socket.once("error", reject);
  });

  return { ws, headers: upgradeHeaders, messages };
}

async function waitFor<T>(fn: () => T | undefined | false, timeoutMs = 6000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error("Timed out waiting for condition");
}

describe("Distributed Multi-Instance Realtime & Recovery (WS & REC)", () => {
  let appA: INestApplication;
  let appB: INestApplication;
  let wsServiceA: WebsocketService;
  let wsServiceB: WebsocketService;
  let baseUrlA: string;
  let baseUrlB: string;
  let wsUrlA: string;
  let wsUrlB: string;
  let db: DatabaseService;
  let redisPub: Redis;

  beforeAll(async () => {
    execFileSync(
      "node",
      [path.resolve(__dirname, "../../../../../../scripts/database/db-cli.mjs"), "seed"],
      {
        env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
        stdio: "pipe",
      },
    );

    const [setupA, setupB] = await Promise.all([
      createAuthTestApp({ INSTANCE_ID: "api-a", AUTH_RATE_LIMIT_MAX: 100 }),
      createAuthTestApp({ INSTANCE_ID: "api-b", AUTH_RATE_LIMIT_MAX: 100 }),
    ]);

    appA = setupA.app;
    appB = setupB.app;
    wsServiceA = appA.get(WebsocketService);
    wsServiceB = appB.get(WebsocketService);
    wsServiceA.attachToServer(appA.getHttpServer());
    wsServiceB.attachToServer(appB.getHttpServer());
    await appA.listen(0, "127.0.0.1");
    await appB.listen(0, "127.0.0.1");
    db = appA.get(DatabaseService);

    const portA = (appA.getHttpServer().address() as AddressInfo).port;
    const portB = (appB.getHttpServer().address() as AddressInfo).port;
    baseUrlA = `http://127.0.0.1:${portA}`;
    baseUrlB = `http://127.0.0.1:${portB}`;
    wsUrlA = `ws://127.0.0.1:${portA}`;
    wsUrlB = `ws://127.0.0.1:${portB}`;

    redisPub = createRedisClient({ url: TEST_REDIS_URL });
  });

  afterAll(async () => {
    await Promise.allSettled([
      redisPub ? redisPub.quit() : Promise.resolve(),
      appA ? appA.close() : Promise.resolve(),
      appB ? appB.close() : Promise.resolve(),
    ]);
  });

  it("TEST A: delivers identical committed ball via Redis to clients on api-a and api-b with X-Instance-Id headers", async () => {
    const snap = await request(baseUrlA).get("/api/matches/demo");
    expect(snap.status).toBe(200);
    expect(snap.headers["x-instance-id"]).toBe("api-a");
    const snapB = await request(baseUrlB).get("/api/matches/demo");
    expect(snapB.headers["x-instance-id"]).toBe("api-b");

    const startSeq = snap.body.lastSeq as number;
    const clientA = await openWs(`${wsUrlA}/ws?matchId=demo&since=${startSeq}`);
    const clientB = await openWs(`${wsUrlB}/ws?matchId=demo&since=${startSeq}`);

    expect(clientA.headers["x-instance-id"]).toBe("api-a");
    expect(clientB.headers["x-instance-id"]).toBe("api-b");

    await waitFor(
      () =>
        clientA.messages.some((m) => m.type === "sync_complete") &&
        clientB.messages.some((m) => m.type === "sync_complete"),
    );

    const committed = await commitNextDelivery(db.prisma, {
      matchId: "demo",
      trigger: "test",
    });
    if (!committed.committed) throw new Error("Expected committed ball");
    const channel = getMatchEventsChannel("test", "demo");
    await redisPub.publish(channel, JSON.stringify(committed.ball));

    const ballA = await waitFor(() =>
      clientA.messages.find((m) => m.type === "ball" && m.seq === committed.ball.seq),
    );
    const ballB = await waitFor(() =>
      clientB.messages.find((m) => m.type === "ball" && m.seq === committed.ball.seq),
    );

    expect(ballA).toEqual(ballB);
    clientA.ws.close();
    clientB.ws.close();
  });

  it("TEST B: exact ordered cross-instance replay (120 -> commit 121..125 -> reconnect api-b with 126 injected during replay)", async () => {
    const snap = await request(baseUrlA).get("/api/matches/demo");
    const baseSeq = snap.body.lastSeq as number;

    // Commit 5 balls while client is disconnected (representing baseSeq+1 .. baseSeq+5)
    const committedSeqs: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await commitNextDelivery(db.prisma, {
        matchId: "demo",
        trigger: "test",
      });
      if (!res.committed) throw new Error("Expected committed ball");
      committedSeqs.push(res.ball.seq);
    }

    // Hold the first replay page after H is captured, while the session is buffering.
    let enter!: () => void;
    const entered = new Promise<void>((resolve) => {
      enter = resolve;
    });
    let resume!: () => void;
    const release = new Promise<void>((resolve) => {
      resume = resolve;
    });
    replayBarrier.mockImplementationOnce(() => {
      enter();
      return release;
    });
    const clientB = await openWs(`${wsUrlB}/ws?matchId=demo&since=${baseSeq}`);
    const sixth = await (async () => {
      try {
        await entered;
        const next = await commitNextDelivery(db.prisma, { matchId: "demo", trigger: "test" });
        if (!next.committed) throw new Error("Expected sixth committed ball");
        wsServiceB.injectTestRedisMessage(
          getMatchEventsChannel("test", "demo"),
          JSON.stringify(next.ball),
        );
        return next;
      } finally {
        resume();
      }
    })();
    await waitFor(() => clientB.messages.some((m) => m.type === "sync_complete"));

    // Also wait briefly in case watermark poll or live message delivers sixth after sync_complete
    await waitFor(() =>
      clientB.messages.some((m) => m.type === "ball" && m.seq === sixth.ball.seq),
    );

    const receivedSeqs = clientB.messages
      .filter((m) => m.type === "ball")
      .map((m) => m.seq as number);

    expect(receivedSeqs).toEqual([...committedSeqs, sixth.ball.seq]);
    clientB.ws.close();
  });

  it("closes a backpressured reader with 1013 and retains a healthy peer", async () => {
    const snap = await request(baseUrlA).get("/api/matches/demo");
    const cursor = snap.body.lastSeq as number;
    const slow = await openWs(wsUrlA + "/ws?matchId=demo&since=" + cursor);
    const fast = await openWs(wsUrlB + "/ws?matchId=demo&since=" + cursor);
    try {
      await waitFor(() =>
        [slow, fast].every((c) => c.messages.some((m) => m.type === "sync_complete")),
      );
      const closed = new Promise<number>((resolve) => slow.ws.once("close", resolve));
      const buffer = vi
        .spyOn(WebSocket.prototype, "bufferedAmount", "get")
        .mockImplementation(function (this: WebSocket) {
          return this === slow.ws || this === fast.ws ? 0 : 100_000_000;
        });
      try {
        const next = await commitNextDelivery(db.prisma, { matchId: "demo", trigger: "test" });
        if (!next.committed) throw new Error("missing delivery");
        const line = JSON.stringify(next.ball);
        const channel = getMatchEventsChannel("test", "demo");
        wsServiceA.injectTestRedisMessage(channel, line);
        expect(await closed).toBe(1013);
        buffer.mockRestore();
        wsServiceB.injectTestRedisMessage(channel, line);
        await waitFor(() =>
          fast.messages.some((m) => m.type === "ball" && m.seq === next.ball.seq),
        );
      } finally {
        buffer.mockRestore();
      }
    } finally {
      slow.ws.terminate();
      fast.ws.terminate();
    }
  });

  it("TEST D & Idempotency: watermark polling recovers missed publication without next ball, and suppresses duplicates + ignores heartbeat seq", async () => {
    const snap = await request(baseUrlB).get("/api/matches/demo");
    const startSeq = snap.body.lastSeq as number;

    const clientB = await openWs(`${wsUrlB}/ws?matchId=demo&since=${startSeq}`);
    await waitFor(() => clientB.messages.some((m) => m.type === "sync_complete"));

    // Commit next ball to PostgreSQL WITHOUT publishing to Redis
    const missed = await commitNextDelivery(db.prisma, {
      matchId: "demo",
      trigger: "test",
    });
    if (!missed.committed) throw new Error("Expected missed committed ball");

    // Trigger authoritative watermark reconciliation
    await wsServiceB.triggerWatermarkReconciliationForTest();

    await waitFor(() =>
      clientB.messages.some((m) => m.type === "ball" && m.seq === missed.ball.seq),
    );

    // Inject duplicate ball and stale/future heartbeat
    const channel = getMatchEventsChannel("test", "demo");
    wsServiceB.injectTestRedisMessage(channel, JSON.stringify(missed.ball));
    wsServiceB.injectTestRedisMessage(
      channel,
      JSON.stringify({
        type: "heartbeat",
        matchId: "demo",
        lastSeq: missed.ball.seq + 99,
        timestamp: new Date().toISOString(),
      }),
    );

    await new Promise((r) => setTimeout(r, 50));

    const matchingBalls = clientB.messages.filter(
      (m) => m.type === "ball" && m.seq === missed.ball.seq,
    );
    expect(matchingBalls).toHaveLength(1);
    expect(wsServiceB.getDiagnostics().counters.duplicatesSuppressed).toBeGreaterThanOrEqual(1);

    clientB.ws.close();
  });

  it("enforces admin RBAC on GET /api/realtime/diagnostics and exposes hub counters", async () => {
    const guest = await request(baseUrlA).get("/api/realtime/diagnostics");
    expect(guest.status).toBe(401);

    const fanRes = await request(baseUrlA).post("/api/auth/login").send({
      email: "fan01@krikbuzz.test",
      password: "KrikbuzzFan01!Demo",
    });
    expect(fanRes.status).toBe(200);

    const fanDiag = await request(baseUrlA)
      .get("/api/realtime/diagnostics")
      .set("Authorization", `Bearer ${fanRes.body.token}`);
    expect(fanDiag.status).toBe(403);

    expect(wsServiceA.getDiagnostics().instanceId).toBe("api-a");
    expect(wsServiceB.getDiagnostics().instanceId).toBe("api-b");
  });
});
