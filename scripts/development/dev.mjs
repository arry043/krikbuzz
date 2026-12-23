import fs from "node:fs";
import path from "node:path";

import {
  PID_FILE,
  checkDockerOrExit,
  ensureLocalEnv,
  getComposeRunningServices,
  loadEnv,
  runCommand,
  spawnPrefixed,
  waitForComposeHealth,
  waitForHttp,
} from "../utilities/lib.mjs";

const FULL_STACK_CONFLICT_SERVICES = ["api-a", "web", "proxy", "simulator", "worker", "relay"];

async function main() {
  checkDockerOrExit();
  if (!ensureLocalEnv()) process.exit(1);

  const env = loadEnv();
  const webPort = env.WEB_PORT || "3000";
  const apiPort = env.API_PORT || "4000";
  const pgPort = env.POSTGRES_PORT || "5432";
  const redisPort = env.REDIS_PORT || "6379";

  // Detect conflicting full Docker stack
  const running = getComposeRunningServices();
  const conflicts = running.filter((s) => FULL_STACK_CONFLICT_SERVICES.includes(s));
  if (conflicts.length > 0) {
    console.error(
      `ERROR: Conflicting Docker application services are running: ${conflicts.join(", ")}.`,
    );
    console.error("Stop them first with `npm run docker:down` before running `npm run dev`.");
    process.exit(1);
  }

  console.log("Starting infrastructure dependencies (postgres, redis)...");
  const upRes = runCommand("docker", ["compose", "up", "-d", "postgres", "redis"], {
    stdio: "inherit",
  });
  if (upRes.status !== 0) {
    console.error("ERROR: Failed to start PostgreSQL/Redis containers.");
    process.exit(upRes.status ?? 1);
  }

  const [pgHealthy, redisHealthy] = await Promise.all([
    waitForComposeHealth([], "postgres", 60_000),
    waitForComposeHealth([], "redis", 60_000),
  ]);

  if (!pgHealthy || !redisHealthy) {
    console.error(
      `ERROR: Infrastructure did not become healthy (postgres=${pgHealthy}, redis=${redisHealthy}).`,
    );
    process.exit(1);
  }

  // Build shared workspace packages once before launching host processes
  console.log("Building shared workspace packages...");
  const buildRes = runCommand("pnpm", ["turbo", "run", "build", "--filter=./packages/*"], {
    stdio: "inherit",
  });
  if (buildRes.status !== 0) {
    console.error("ERROR: Failed to build shared packages.");
    process.exit(buildRes.status ?? 1);
  }

  const hostEnv = {
    ...process.env,
    ...env,
    NODE_ENV: "development",
    API_INTERNAL_URL: `http://127.0.0.1:${apiPort}`,
  };

  const managed = [
    { name: "api", args: ["--filter", "@krikbuzz/api", "dev"], color: "32" },
    { name: "web", args: ["--filter", "@krikbuzz/web", "dev"], color: "36" },
    { name: "simulator", args: ["--filter", "@krikbuzz/simulator", "dev"], color: "33" },
    { name: "worker", args: ["--filter", "@krikbuzz/worker", "dev:worker"], color: "35" },
    { name: "relay", args: ["--filter", "@krikbuzz/worker", "dev:relay"], color: "34" },
  ];

  const children = managed.map((svc) => ({
    name: svc.name,
    child: spawnPrefixed(svc.name, "pnpm", svc.args, hostEnv, svc.color),
  }));

  fs.mkdirSync(path.dirname(PID_FILE), { recursive: true });
  fs.writeFileSync(
    PID_FILE,
    JSON.stringify(
      {
        startedAt: new Date().toISOString(),
        pids: children.map((c) => ({ name: c.name, pid: c.child.pid })),
      },
      null,
      2,
    ),
  );

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\nReceived ${signal}. Stopping managed host dev processes...`);
    for (const { child } of children) {
      if (child.pid && !child.killed) {
        child.kill("SIGTERM");
      }
    }
    try {
      if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
    } catch {
      // ignore
    }
    setTimeout(() => {
      for (const { child } of children) {
        if (child.exitCode === null && child.pid) {
          try {
            child.kill("SIGKILL");
          } catch {
            // ignore
          }
        }
      }
      process.exit(0);
    }, 3000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  const [apiCheck, webCheck] = await Promise.all([
    waitForHttp(`http://127.0.0.1:${apiPort}/api/health`, {
      timeoutMs: 60_000,
      matchBody: (body) => body.trim() === '{"status":"ok"}',
    }),
    waitForHttp(`http://127.0.0.1:${webPort}/`, { timeoutMs: 60_000 }),
  ]);

  console.log("\n========================================");
  console.log("KRIKBUZZ LIVE — Development Environment");
  console.log("========================================");
  console.log(`Frontend       http://localhost:${webPort}`);
  console.log(`API            http://localhost:${apiPort}`);
  console.log(`Health         http://localhost:${apiPort}/api/health`);
  console.log(`Readiness      http://localhost:${apiPort}/api/health/ready`);
  console.log(`PostgreSQL     localhost:${pgPort}`);
  console.log(`Redis          localhost:${redisPort}`);
  console.log("");
  console.log(`Web            ${webCheck.ok ? "READY" : `FAILED (${webCheck.error})`}`);
  console.log(`API            ${apiCheck.ok ? "READY" : `FAILED (${apiCheck.error})`}`);
  console.log(`PostgreSQL     ${pgHealthy ? "HEALTHY" : "UNHEALTHY"}`);
  console.log(`Redis          ${redisHealthy ? "HEALTHY" : "UNHEALTHY"}`);
  console.log("Simulator      IDLE — Phase 04");
  console.log("Worker         IDLE — Future handlers");
  console.log("Relay          IDLE — Phase 03");
  console.log("========================================");
  console.log("Press Ctrl+C to stop managed host processes.\n");

  // Keep parent alive until a shutdown signal arrives
  await new Promise(() => {});
}

main().catch((err) => {
  console.error("dev launcher failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
