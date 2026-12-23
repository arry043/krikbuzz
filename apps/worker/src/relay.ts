import { loadWorkerEnv } from "@krikbuzz/config";
import { createLogger } from "@krikbuzz/logger";

function main(): void {
  const env = loadWorkerEnv();
  const logger = createLogger({
    service: "relay",
    instanceId: env.INSTANCE_ID === "api-a" ? "relay-1" : env.INSTANCE_ID,
    env: env.NODE_ENV,
    level: env.LOG_LEVEL,
  });

  logger.info("Outbox relay started in IDLE mode (outbox fan-out begins in PHASE-03)", {
    state: "IDLE",
    phase: env.APP_PHASE,
  });

  const keepAlive = setInterval(() => {
    logger.debug("Relay heartbeat — IDLE (PHASE-03 pending)");
  }, 60_000);

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Relay shutting down gracefully", { signal });
    clearInterval(keepAlive);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
