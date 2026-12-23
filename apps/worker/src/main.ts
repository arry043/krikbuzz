import { loadWorkerEnv } from "@krikbuzz/config";
import { createLogger } from "@krikbuzz/logger";

function main(): void {
  const env = loadWorkerEnv();
  const logger = createLogger({
    service: "worker",
    instanceId: env.INSTANCE_ID === "api-a" ? "worker-1" : env.INSTANCE_ID,
    env: env.NODE_ENV,
    level: env.LOG_LEVEL,
  });

  logger.info("Background worker started in IDLE mode (AI and push handlers arrive in PHASE-10+)", {
    state: "IDLE",
    phase: env.APP_PHASE,
    aiProvider: env.AI_PROVIDER,
    aiModel: env.AI_MODEL,
  });

  const keepAlive = setInterval(() => {
    logger.debug("Worker heartbeat — IDLE (future handlers pending)");
  }, 60_000);

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Worker shutting down gracefully", { signal });
    clearInterval(keepAlive);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
