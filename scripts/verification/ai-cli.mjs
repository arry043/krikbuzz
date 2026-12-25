import fs from "node:fs";

if (!process.env.DATABASE_URL && fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

const sub = process.argv[2] || "status";
const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:8080";

async function main() {
  const { AI_PACKAGE_STATUS, GeminiProvider, GroqProvider } =
    await import("../../packages/ai/dist/index.js");

  if (sub === "status") {
    const gemini = new GeminiProvider();
    const groq = new GroqProvider();
    console.log(
      JSON.stringify(
        {
          ...AI_PACKAGE_STATUS,
          geminiConfigured: gemini.isConfigured(),
          groqConfigured: groq.isConfigured(),
        },
        null,
        2,
      ),
    );
    return;
  }

  if (sub === "moderate") {
    const text = process.argv.slice(3).join(" ") || "What a six!";
    const { ModerationService } = await import("../../packages/ai/dist/index.js");
    const svc = new ModerationService({ allowLocalRulesFallback: true });
    const decision = await svc.moderateMessage(text);
    console.log(JSON.stringify(decision, null, 2));
    return;
  }

  if (sub === "reconcile") {
    const { disconnectSharedPrismaClient, getSharedPrismaClient, reconcileMissingAiWork } =
      await import("../../packages/database/dist/index.js");
    const prisma = getSharedPrismaClient();
    try {
      const res = await reconcileMissingAiWork(prisma, { matchId: "demo", limit: 50 });
      console.log(JSON.stringify(res, null, 2));
    } finally {
      await disconnectSharedPrismaClient();
    }
    return;
  }

  if (sub === "queues" || sub === "budget" || sub === "metrics") {
    const { disconnectSharedPrismaClient, getSharedPrismaClient } =
      await import("../../packages/database/dist/index.js");
    const prisma = getSharedPrismaClient();
    try {
      const [pendingAiOutbox, commentaryCounts, summaryCounts] = await Promise.all([
        prisma.outboxEvent.count({ where: { destination: "ai", published_at: null } }),
        prisma.commentary.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.inningsSummary.groupBy({ by: ["status"], _count: { _all: true } }),
      ]);
      console.log(
        JSON.stringify(
          {
            pendingAiOutbox,
            commentaryCounts: Object.fromEntries(
              commentaryCounts.map((c) => [c.status, c._count._all]),
            ),
            summaryCounts: Object.fromEntries(summaryCounts.map((s) => [s.status, s._count._all])),
          },
          null,
          2,
        ),
      );
    } finally {
      await disconnectSharedPrismaClient();
    }
    return;
  }

  if (sub === "verify:ask") {
    const res = await fetch(`${BASE_URL}/api/matches/demo/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "Who is the top scorer?" }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    console.log(JSON.stringify(await res.json(), null, 2));
    return;
  }

  throw new Error(`Unknown ai-cli subcommand: ${sub}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
