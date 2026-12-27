import { Controller, Get, Header, HttpCode, HttpStatus, Inject } from "@nestjs/common";
import { AiBudgetService } from "@krikbuzz/ai";
import type { ApiEnv } from "@krikbuzz/config";
import { createRedisClient } from "@krikbuzz/redis";
import { API_ENV_TOKEN } from "../../config/app-config.tokens";
import { Roles } from "../auth/decorators/roles.decorator";
import { DatabaseService } from "../database/database.service";

@Controller("ai")
export class AiDiagnosticsController {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(API_ENV_TOKEN) private readonly env: ApiEnv,
  ) {}

  @Roles("admin")
  @Get("diagnostics")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async getDiagnostics() {
    const [pendingAiOutbox, commentaryCounts, summaryCounts] = await Promise.all([
      this.db.prisma.outboxEvent.count({
        where: { destination: "ai", published_at: null },
      }),
      this.db.prisma.commentary.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      this.db.prisma.inningsSummary.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const redis = createRedisClient({ url: this.env.REDIS_URL, lazyConnect: true });
    let budget = null;
    try {
      await redis.connect();
      const budgetSvc = new AiBudgetService(redis);
      budget = await budgetSvc.getSnapshot();
    } catch {
      budget = null;
    } finally {
      await redis.quit().catch(() => {});
    }

    return {
      providers: {
        primary: process.env.AI_PROVIDER || "gemini",
        model: process.env.GEMINI_MODEL || process.env.AI_MODEL || "gemini-3.5-flash-lite",
        geminiConfigured: Boolean(this.env.GEMINI_API_KEY),
        groqConfigured: Boolean(this.env.GROQ_API_KEY),
      },
      pendingAiOutbox,
      commentaryCounts: Object.fromEntries(commentaryCounts.map((c) => [c.status, c._count._all])),
      summaryCounts: Object.fromEntries(summaryCounts.map((s) => [s.status, s._count._all])),
      budget,
    };
  }
}
