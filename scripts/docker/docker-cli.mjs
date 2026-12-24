import readline from "node:readline/promises";

import {
  PID_FILE,
  checkDockerOrExit,
  ensureLocalEnv,
  loadEnv,
  runCommand,
  waitForComposeHealth,
  waitForHttp,
} from "../utilities/lib.mjs";
import fs from "node:fs";

const DEV_COMPOSE_ARGS = ["-f", "compose.yaml", "-f", "compose.dev.yaml"];
const PROD_COMPOSE_ARGS = ["-f", "compose.yaml"];

function runCompose(composeArgs, args, { inherit = true } = {}) {
  const res = runCommand("docker", ["compose", ...composeArgs, ...args], {
    stdio: inherit ? "inherit" : "pipe",
  });
  return res;
}

function checkNoHostDevConflict() {
  if (fs.existsSync(PID_FILE)) {
    console.error(
      "ERROR: Host development processes appear to be running (.pids/dev.pids.json exists).",
    );
    console.error(
      "Stop them first with `npm run dev:stop` (or Ctrl+C) before starting the full Docker stack.",
    );
    process.exit(1);
  }
}

async function waitForFullStack(composeArgs, env) {
  const proxyPort = env.PROXY_PORT || "8080";
  const [pgOk, redisOk] = await Promise.all([
    waitForComposeHealth(composeArgs, "postgres", 60_000),
    waitForComposeHealth(composeArgs, "redis", 60_000),
  ]);
  const migrateRes = runCompose(composeArgs, ["ps", "-a", "--format", "json", "migrate"], {
    inherit: false,
  });
  let migrateOk = false;
  if (migrateRes.status === 0 && migrateRes.stdout) {
    try {
      const parsed = JSON.parse(migrateRes.stdout.trim());
      const entry = Array.isArray(parsed) ? parsed[0] : parsed;
      migrateOk = entry?.State === "exited" && entry?.ExitCode === 0;
    } catch {
      migrateOk = false;
    }
  }
  const apiOk = await waitForComposeHealth(composeArgs, "api-a", 90_000);
  const webOk = await waitForComposeHealth(composeArgs, "web", 90_000);
  const healthRes = await waitForHttp(`http://127.0.0.1:${proxyPort}/api/health`, {
    timeoutMs: 60_000,
    matchBody: (body) => body.trim() === '{"status":"ok"}',
  });
  const readyRes = await waitForHttp(`http://127.0.0.1:${proxyPort}/api/health/ready`, {
    timeoutMs: 30_000,
    matchBody: (body) => body.trim() === '{"status":"ready"}',
  });

  console.log("\n========================================");
  console.log("KRIKBUZZ LIVE — Docker Environment");
  console.log("========================================");
  console.log(`Application    http://localhost:${proxyPort}`);
  console.log(`Health         http://localhost:${proxyPort}/api/health`);
  console.log(`Readiness      http://localhost:${proxyPort}/api/health/ready`);
  console.log(`PostgreSQL     localhost:${env.POSTGRES_PORT || "5432"}`);
  console.log(`Redis          localhost:${env.REDIS_PORT || "6379"}`);
  console.log("");
  console.log(`PostgreSQL     ${pgOk ? "HEALTHY" : "UNHEALTHY"}`);
  console.log(`Redis          ${redisOk ? "HEALTHY" : "UNHEALTHY"}`);
  console.log(`Migrate        ${migrateOk ? "COMPLETED (exit 0)" : "FAILED/PENDING"}`);
  console.log(`API (api-a)    ${apiOk ? "HEALTHY" : "UNHEALTHY"}`);
  console.log(`Web            ${webOk ? "HEALTHY" : "UNHEALTHY"}`);
  console.log(`Proxy /health  ${healthRes.ok ? "PASS" : `FAIL (${healthRes.error})`}`);
  console.log(`Proxy /ready   ${readyRes.ok ? "PASS" : `FAIL (${readyRes.error})`}`);
  console.log("Simulator      IDLE — Phase 04");
  console.log("Worker         IDLE — Future handlers");
  console.log("Relay          IDLE — Phase 03");
  console.log("========================================\n");

  if (!pgOk || !redisOk || !apiOk || !webOk || !healthRes.ok || !readyRes.ok) {
    process.exit(1);
  }
}

async function handleReset() {
  const env = loadEnv();
  const dbUrl = env.DATABASE_URL || "";
  if (
    env.NODE_ENV === "production" ||
    (dbUrl &&
      !dbUrl.includes("127.0.0.1") &&
      !dbUrl.includes("localhost") &&
      !dbUrl.includes("@postgres:"))
  ) {
    console.error(
      "REFUSED: docker:reset cannot run against production or external database targets.",
    );
    process.exit(1);
  }

  console.log(
    "WARNING: This will permanently DELETE local Docker volumes for project 'krikbuzz-live':",
  );
  console.log("  - krikbuzz_pgdata");
  console.log("  - krikbuzz_redisdata");

  if (!process.stdin.isTTY) {
    console.error("REFUSED: docker:reset requires interactive terminal confirmation.");
    process.exit(1);
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question("Type 'RESET krikbuzz-live' to confirm: ");
    if (answer.trim() !== "RESET krikbuzz-live") {
      console.log("Reset cancelled.");
      process.exit(0);
    }
  } finally {
    rl.close();
  }

  const res = runCompose(PROD_COMPOSE_ARGS, ["down", "--volumes", "--remove-orphans"]);
  process.exit(res.status ?? 0);
}

async function main() {
  const [, , action = "status", targetService] = process.argv;
  checkDockerOrExit();

  switch (action) {
    case "up":
    case "prod": {
      checkNoHostDevConflict();
      if (!ensureLocalEnv()) process.exit(1);
      const env = loadEnv();
      const res = runCompose(PROD_COMPOSE_ARGS, ["up", "-d", "--build"]);
      if (res.status !== 0) process.exit(res.status ?? 1);
      await waitForFullStack(PROD_COMPOSE_ARGS, env);
      return;
    }

    case "dev": {
      checkNoHostDevConflict();
      if (!ensureLocalEnv()) process.exit(1);
      const env = loadEnv();
      const res = runCompose(DEV_COMPOSE_ARGS, ["up", "-d", "--build"]);
      if (res.status !== 0) process.exit(res.status ?? 1);
      await waitForFullStack(DEV_COMPOSE_ARGS, env);
      return;
    }

    case "down":
    case "prod:down": {
      const res = runCompose(PROD_COMPOSE_ARGS, ["down"]);
      process.exit(res.status ?? 0);
      return;
    }

    case "dev:down": {
      const res = runCompose(DEV_COMPOSE_ARGS, ["down"]);
      process.exit(res.status ?? 0);
      return;
    }

    case "build": {
      if (!ensureLocalEnv()) process.exit(1);
      const res = runCompose(PROD_COMPOSE_ARGS, ["build"]);
      process.exit(res.status ?? 0);
      return;
    }

    case "rebuild": {
      if (!ensureLocalEnv()) process.exit(1);
      const env = loadEnv();
      const res = runCompose(PROD_COMPOSE_ARGS, ["up", "-d", "--build", "--force-recreate"]);
      if (res.status !== 0) process.exit(res.status ?? 1);
      await waitForFullStack(PROD_COMPOSE_ARGS, env);
      return;
    }

    case "restart": {
      const env = loadEnv();
      const res = runCompose(PROD_COMPOSE_ARGS, ["restart"]);
      if (res.status !== 0) process.exit(res.status ?? 1);
      await waitForFullStack(PROD_COMPOSE_ARGS, env);
      return;
    }

    case "infra": {
      if (!ensureLocalEnv()) process.exit(1);
      const res = runCompose(PROD_COMPOSE_ARGS, ["up", "-d", "postgres", "redis"]);
      if (res.status !== 0) process.exit(res.status ?? 1);
      const [pgOk, redisOk] = await Promise.all([
        waitForComposeHealth(PROD_COMPOSE_ARGS, "postgres", 60_000),
        waitForComposeHealth(PROD_COMPOSE_ARGS, "redis", 60_000),
      ]);
      console.log(`PostgreSQL: ${pgOk ? "HEALTHY" : "UNHEALTHY"}`);
      console.log(`Redis     : ${redisOk ? "HEALTHY" : "UNHEALTHY"}`);
      process.exit(pgOk && redisOk ? 0 : 1);
      return;
    }

    case "infra:down": {
      const res = runCompose(PROD_COMPOSE_ARGS, ["stop", "postgres", "redis"]);
      process.exit(res.status ?? 0);
      return;
    }

    case "status": {
      const res = runCompose(PROD_COMPOSE_ARGS, ["ps"]);
      process.exit(res.status ?? 0);
      return;
    }

    case "logs": {
      const args = ["logs", "-f", "--tail=100"];
      if (targetService) args.push(targetService);
      const res = runCompose(PROD_COMPOSE_ARGS, args);
      process.exit(res.status ?? 0);
      return;
    }

    case "health": {
      const env = loadEnv();
      const proxyPort = env.PROXY_PORT || "8080";
      const healthRes = await waitForHttp(`http://127.0.0.1:${proxyPort}/api/health`, {
        timeoutMs: 5000,
        matchBody: (body) => body.trim() === '{"status":"ok"}',
      });
      const readyRes = await waitForHttp(`http://127.0.0.1:${proxyPort}/api/health/ready`, {
        timeoutMs: 5000,
        matchBody: (body) => body.trim() === '{"status":"ready"}',
      });
      const webRes = await waitForHttp(`http://127.0.0.1:${proxyPort}/`, { timeoutMs: 5000 });
      console.log(
        `Proxy /api/health       : ${healthRes.ok ? "PASS" : `FAIL (${healthRes.error})`}`,
      );
      console.log(`Proxy /api/health/ready : ${readyRes.ok ? "PASS" : `FAIL (${readyRes.error})`}`);
      console.log(`Proxy /                 : ${webRes.ok ? "PASS" : `FAIL (${webRes.error})`}`);
      process.exit(healthRes.ok && readyRes.ok && webRes.ok ? 0 : 1);
      return;
    }

    case "reset": {
      await handleReset();
      return;
    }

    default:
      console.error(`Unknown docker-cli action: ${action}`);
      process.exit(1);
  }
}

main().catch((err) => {
  console.error("docker-cli failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
