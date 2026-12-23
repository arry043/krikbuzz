import { loadSimulatorEnv } from "@krikbuzz/config";
import { createLogger } from "@krikbuzz/logger";

function main(): void {
  const env = loadSimulatorEnv();
  const logger = createLogger({
    service: "simulator",
    instanceId: env.INSTANCE_ID === "api-a" ? "simulator-1" : env.INSTANCE_ID,
    env: env.NODE_ENV,
    level: env.LOG_LEVEL,
  });

  logger.info("Simulator started in IDLE mode (cricket simulation begins in PHASE-04)", {
    state: "IDLE",
    phase: env.APP_PHASE,
    simulatorEnabled: env.SIMULATOR_ENABLED,
    intervalMs: env.SIMULATOR_INTERVAL_MS,
  });

  const keepAlive = setInterval(() => {
    logger.debug("Simulator heartbeat — IDLE (PHASE-04 pending)");
  }, 60_000);

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Simulator shutting down gracefully", { signal });
    clearInterval(keepAlive);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
