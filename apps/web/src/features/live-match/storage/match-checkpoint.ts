import type { Ball, MatchSummary } from "@krikbuzz/contracts";

export const CHECKPOINT_SCHEMA_VERSION = 1;
const DB_NAME = "krikbuzz_live_checkpoints";
const STORE_NAME = "checkpoints";
const DB_VERSION = 1;

export interface MatchCheckpoint {
  schemaVersion: number;
  matchId: string;
  cycleId: number;
  lastSeq: number;
  match: MatchSummary;
  recentBalls: Ball[];
  freeHit: boolean;
  updatedAt: number;
}

function openCheckpointDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "matchId" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function isValidCheckpoint(value: unknown, expectedMatchId: string): value is MatchCheckpoint {
  if (!value || typeof value !== "object") return false;
  const obj = value as Partial<MatchCheckpoint>;
  return (
    obj.schemaVersion === CHECKPOINT_SCHEMA_VERSION &&
    obj.matchId === expectedMatchId &&
    typeof obj.cycleId === "number" &&
    Number.isInteger(obj.cycleId) &&
    obj.cycleId >= 1 &&
    typeof obj.lastSeq === "number" &&
    Number.isInteger(obj.lastSeq) &&
    obj.lastSeq >= 0 &&
    typeof obj.updatedAt === "number" &&
    obj.match !== null &&
    typeof obj.match === "object" &&
    obj.match.id === expectedMatchId &&
    obj.match.lastSeq === obj.lastSeq &&
    Array.isArray(obj.recentBalls)
  );
}

export async function readMatchCheckpoint(matchId: string): Promise<MatchCheckpoint | null> {
  const db = await openCheckpointDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(matchId);
      req.onsuccess = () => {
        const result = req.result;
        resolve(isValidCheckpoint(result, matchId) ? result : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

/**
 * Atomically persists score + cursor checkpoint in a single IndexedDB transaction.
 * Rejects stale writes from older tabs or older sequences.
 */
export async function writeMatchCheckpoint(checkpoint: MatchCheckpoint): Promise<boolean> {
  const db = await openCheckpointDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(checkpoint.matchId);

      getReq.onsuccess = () => {
        const existing = getReq.result;
        if (
          isValidCheckpoint(existing, checkpoint.matchId) &&
          (existing.lastSeq > checkpoint.lastSeq ||
            (existing.lastSeq === checkpoint.lastSeq && existing.cycleId > checkpoint.cycleId))
        ) {
          // Never regress a newer stored checkpoint
          return;
        }
        store.put({
          ...checkpoint,
          schemaVersion: CHECKPOINT_SCHEMA_VERSION,
          recentBalls: checkpoint.recentBalls.slice(0, 24),
        });
      };

      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}
