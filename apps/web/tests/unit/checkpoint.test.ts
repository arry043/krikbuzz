import { describe, expect, it } from "vitest";
import type { MatchSummary } from "@krikbuzz/contracts";
import {
  CHECKPOINT_SCHEMA_VERSION,
  readMatchCheckpoint,
  writeMatchCheckpoint,
  type MatchCheckpoint,
} from "../../src/features/live-match/storage/match-checkpoint";

function makeSummary(seq: number, cycleId = 1, runs = 42): MatchSummary {
  return {
    id: "demo",
    title: "India vs Australia",
    format: "T20",
    status: "live",
    isSimulated: true,
    cycleId,
    lastSeq: seq,
    innings: 1,
    over: 5,
    battingTeam: "India",
    bowlingTeam: "Australia",
    striker: "Virat Kohli",
    nonStriker: "Rohit Sharma",
    bowler: "Mitchell Starc",
    target: null,
    requiredRunRate: null,
    score: {
      runs,
      wickets: 1,
      legalBalls: 25,
      overs: "4.1",
      runRate: 10.08,
    },
    predictionWindow: {
      innings: 1,
      over: 5,
      status: "open",
    },
    updatedAt: "2026-12-24T12:00:00.000Z",
  };
}

describe("IndexedDB Match Checkpoint Persistence", () => {
  it("falls back gracefully without throwing when indexedDB is unavailable", async () => {
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: undefined,
      configurable: true,
    });
    try {
      const readRes = await readMatchCheckpoint("demo");
      expect(readRes).toBeNull();
      const writeRes = await writeMatchCheckpoint({
        schemaVersion: CHECKPOINT_SCHEMA_VERSION,
        matchId: "demo",
        cycleId: 1,
        lastSeq: 10,
        match: makeSummary(10),
        recentBalls: [],
        freeHit: false,
        updatedAt: Date.now(),
      });
      expect(writeRes).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it("writes and reads coherent checkpoints and rejects regressive writes", async () => {
    const store = new Map<string, MatchCheckpoint>();
    const mockIndexedDb = {
      open: () => {
        const req: Record<string, unknown> = {
          result: {
            objectStoreNames: { contains: () => true },
            createObjectStore: () => ({}),
            close: () => {},
            transaction: () => {
              const tx: Record<string, unknown> = {
                oncomplete: null,
                onerror: null,
                onabort: null,
                objectStore: () => ({
                  get: (key: string) => {
                    const getReq: Record<string, unknown> = {
                      result: store.get(key),
                      onsuccess: null,
                      onerror: null,
                    };
                    queueMicrotask(() => {
                      if (typeof getReq.onsuccess === "function") getReq.onsuccess();
                      if (typeof tx.oncomplete === "function") tx.oncomplete();
                    });
                    return getReq;
                  },
                  put: (val: MatchCheckpoint) => {
                    store.set(val.matchId, val);
                  },
                }),
              };
              return tx;
            },
          },
          onsuccess: null,
          onerror: null,
          onblocked: null,
          onupgradeneeded: null,
        };
        queueMicrotask(() => {
          if (typeof req.onsuccess === "function") req.onsuccess();
        });
        return req;
      },
    };

    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: { indexedDB: mockIndexedDb },
      configurable: true,
    });

    try {
      await writeMatchCheckpoint({
        schemaVersion: CHECKPOINT_SCHEMA_VERSION,
        matchId: "demo",
        cycleId: 2,
        lastSeq: 150,
        match: makeSummary(150, 2, 120),
        recentBalls: [],
        freeHit: true,
        updatedAt: 1000,
      });

      // Attempt regressive write from an older tab
      await writeMatchCheckpoint({
        schemaVersion: CHECKPOINT_SCHEMA_VERSION,
        matchId: "demo",
        cycleId: 2,
        lastSeq: 148,
        match: makeSummary(148, 2, 114),
        recentBalls: [],
        freeHit: false,
        updatedAt: 900,
      });

      const loaded = await readMatchCheckpoint("demo");
      expect(loaded).not.toBeNull();
      expect(loaded?.lastSeq).toBe(150);
      expect(loaded?.match.score.runs).toBe(120);
      expect(loaded?.freeHit).toBe(true);
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
      });
    }
  });
});
