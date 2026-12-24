import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "../../src/client";
import { createTestPrisma } from "../fixtures/test-db";

const EXPECTED_TABLES = [
  "users",
  "sessions",
  "teams",
  "players",
  "matches",
  "match_cycles",
  "match_state",
  "innings",
  "overs",
  "balls",
  "batting_stats",
  "bowling_stats",
  "partnerships",
  "predictions",
  "leaderboard_entries",
  "chat_messages",
  "moderation_logs",
  "admin_audit_logs",
  "commentaries",
  "innings_summaries",
  "ask_history",
  "push_subscriptions",
  "notification_deliveries",
  "outbox_events",
];

describe("Database Migrations & Schema Catalog Verification", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("materializes all 24 physical tables plus _prisma_migrations", async () => {
    const rows = await prisma.$queryRaw<Array<{ table_name: string }>>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `;
    const tableNames = new Set(rows.map((r) => r.table_name));
    expect(tableNames.has("_prisma_migrations")).toBe(true);
    for (const expected of EXPECTED_TABLES) {
      expect(tableNames.has(expected), `Missing table ${expected}`).toBe(true);
    }
  });

  it("applies the initial migration cleanly in _prisma_migrations", async () => {
    const rows = await prisma.$queryRaw<
      Array<{ migration_name: string; finished_at: Date | null }>
    >`
      SELECT migration_name, finished_at
      FROM _prisma_migrations
      ORDER BY started_at ASC
    `;
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[0]?.migration_name).toContain("initial");
    expect(rows[0]?.finished_at).not.toBeNull();
  });

  it("includes required partial indexes, standings index, and composite foreign keys", async () => {
    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE schemaname = 'public'
    `;
    const idxSet = new Set(indexes.map((i) => i.indexname));
    expect(idxSet.has("one_open_cycle")).toBe(true);
    expect(idxSet.has("one_open_window")).toBe(true);
    expect(idxSet.has("standings")).toBe(true);
    expect(idxSet.has("ready_outbox")).toBe(true);

    const compositeFks = await prisma.$queryRaw<Array<{ table_name: string }>>`
      SELECT conrelid::regclass::text AS table_name
      FROM pg_constraint
      WHERE contype = 'f'
        AND confrelid = 'match_cycles'::regclass
        AND array_length(conkey, 1) = 2
    `;
    const fkTables = new Set(compositeFks.map((f) => f.table_name));
    expect(fkTables.has("match_state")).toBe(true);
    expect(fkTables.has("balls")).toBe(true);
    expect(fkTables.has("outbox_events")).toBe(true);
  });

  it("registers the immutable_balls trigger on balls", async () => {
    const triggers = await prisma.$queryRaw<Array<{ tgname: string }>>`
      SELECT tgname
      FROM pg_trigger
      WHERE NOT tgisinternal AND tgrelid = 'balls'::regclass
    `;
    expect(triggers.some((t) => t.tgname === "immutable_balls")).toBe(true);
  });
});
