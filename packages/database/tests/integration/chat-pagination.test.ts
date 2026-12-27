import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient, listChatMessages } from "../../src/index";

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  "postgresql://krikbuzz_test:krikbuzz_test_local_only@127.0.0.1:55432/krikbuzz_test?schema=public";

process.env.DATABASE_URL = TEST_DB_URL;

describe("UI/UX V2.1 Bounded Chat Cursor Pagination (100+ messages, identical timestamps)", () => {
  const prisma = createPrismaClient();
  const matchId = `chat-page-${crypto.randomBytes(4).toString("hex")}`;
  const userId = crypto.randomUUID();

  beforeAll(async () => {
    await prisma.match.create({
      data: { id: matchId, title: "Chat Pagination Match", format: "T20", status: "live" },
    });
    await prisma.user.create({
      data: {
        id: userId,
        email: `${matchId}@example.com`,
        name: "Pagination Fan",
        password_hash: "hash",
        role: "fan",
      },
    });

    const baseTime = Date.parse("2026-12-27T12:00:00.000Z");
    const rows = Array.from({ length: 105 }, (_, i) => {
      // Group pairs with identical timestamps to verify tie-breaker stability
      const ts = new Date(baseTime + Math.floor(i / 3) * 1000);
      return {
        id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
        match_id: matchId,
        user_id: userId,
        text: `Message #${i + 1}`,
        created_at: ts,
      };
    });
    await prisma.chatMessage.createMany({ data: rows });
  });

  afterAll(async () => {
    await prisma.chatMessage.deleteMany({ where: { match_id: matchId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.match.deleteMany({ where: { id: matchId } });
    await prisma.$disconnect();
  });

  it("fetches latest 30 messages chronologically and paginates backward without gaps or duplicates", async () => {
    const page1 = await listChatMessages(prisma, { matchId, limit: 30 });
    expect(page1).not.toBeNull();
    expect(page1!.messages).toHaveLength(30);
    expect(page1!.messages[0]!.text).toBe("Message #76");
    expect(page1!.messages[29]!.text).toBe("Message #105");
    expect(page1!.nextCursor).toBeTruthy();

    const page2 = await listChatMessages(prisma, {
      matchId,
      before: page1!.nextCursor!,
      limit: 30,
    });
    expect(page2!.messages).toHaveLength(30);
    expect(page2!.messages[0]!.text).toBe("Message #46");
    expect(page2!.messages[29]!.text).toBe("Message #75");

    const page3 = await listChatMessages(prisma, {
      matchId,
      before: page2!.nextCursor!,
      limit: 30,
    });
    expect(page3!.messages).toHaveLength(30);
    expect(page3!.messages[0]!.text).toBe("Message #16");
    expect(page3!.messages[29]!.text).toBe("Message #45");

    const page4 = await listChatMessages(prisma, {
      matchId,
      before: page3!.nextCursor!,
      limit: 30,
    });
    expect(page4!.messages).toHaveLength(15);
    expect(page4!.messages[0]!.text).toBe("Message #1");
    expect(page4!.messages[14]!.text).toBe("Message #15");
    expect(page4!.nextCursor).toBeNull();

    const allIds = [
      ...page4!.messages,
      ...page3!.messages,
      ...page2!.messages,
      ...page1!.messages,
    ].map((m) => m.id);
    expect(new Set(allIds).size).toBe(105);
  });
});
