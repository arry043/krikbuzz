import fs from "node:fs";
import path from "node:path";

import {
  ENV_PATH,
  PID_FILE,
  ROOT_DIR,
  commandVersion,
  getComposeRunningServices,
  isDockerDaemonRunning,
  loadEnv,
  runCommand,
  waitForHttp,
} from "../utilities/lib.mjs";

const results = [];

function record(category, name, status, detail = "") {
  results.push({ category, name, status, detail });
  const pad = status.padEnd(7);
  console.log(`  [${pad}] ${category}: ${name}${detail ? ` — ${detail}` : ""}`);
}

const REQUIRED_FILES = [
  "AGENTS.md",
  "PRD.md",
  "ARCHITECTURE.md",
  "DATABASE_SCHEMA.md",
  "API_CONTRACT.md",
  "UI_UX_SPECIFICATION.md",
  "TESTING_STRATEGY.md",
  "IMPLEMENTATION.md",
  "package.json",
  "pnpm-workspace.yaml",
  "pnpm-lock.yaml",
  "turbo.json",
  "compose.yaml",
  "compose.dev.yaml",
  "compose.test.yaml",
  ".env.example",
  ".gitignore",
  ".dockerignore",
  "infrastructure/nginx/default.conf",
];

async function main() {
  console.log("KRIKBUZZ LIVE — Automated Setup Verification\n");

  // 1. Executables
  for (const [label, cmd, args] of [
    ["Node.js", "node", ["--version"]],
    ["npm", "npm", ["--version"]],
    ["pnpm", "pnpm", ["--version"]],
    ["Docker", "docker", ["--version"]],
    ["Docker Compose", "docker", ["compose", "version", "--short"]],
  ]) {
    const v = commandVersion(cmd, args);
    record("Toolchain", label, v ? "PASS" : "FAIL", v || "not found");
  }

  // 2. Required files
  const missingFiles = REQUIRED_FILES.filter((f) => !fs.existsSync(path.join(ROOT_DIR, f)));
  record(
    "Workspace",
    "Required repository files",
    missingFiles.length === 0 ? "PASS" : "FAIL",
    missingFiles.length === 0
      ? `${REQUIRED_FILES.length}/${REQUIRED_FILES.length} present`
      : `missing: ${missingFiles.join(", ")}`,
  );

  // 3. Workspace package discovery
  const wsRes = runCommand("pnpm", ["list", "-r", "--depth", "0", "--json"]);
  if (wsRes.status === 0) {
    try {
      const pkgs = JSON.parse(wsRes.stdout);
      record(
        "Workspace",
        "pnpm package discovery",
        pkgs.length >= 15 ? "PASS" : "FAIL",
        `${pkgs.length} packages`,
      );
    } catch {
      record("Workspace", "pnpm package discovery", "FAIL", "invalid JSON output");
    }
  } else {
    record("Workspace", "pnpm package discovery", "FAIL", "pnpm list failed");
  }

  // 4. Environment configuration
  const envExists = fs.existsSync(ENV_PATH);
  const env = loadEnv();
  if (!envExists) {
    record("Config", ".env presence", "FAIL", "missing (run npm run setup:env)");
  } else {
    const requiredKeys = [
      "NODE_ENV",
      "WEB_PORT",
      "API_PORT",
      "PROXY_PORT",
      "POSTGRES_PORT",
      "REDIS_PORT",
      "POSTGRES_USER",
      "POSTGRES_PASSWORD",
      "POSTGRES_DB",
      "DATABASE_URL",
      "REDIS_URL",
    ];
    const missing = requiredKeys.filter((k) => !env[k] || env[k].trim() === "");
    record(
      "Config",
      ".env required variables",
      missing.length === 0 ? "PASS" : "FAIL",
      missing.length === 0
        ? `${requiredKeys.length}/${requiredKeys.length} set`
        : `missing: ${missing.join(", ")}`,
    );
  }

  // 5. Docker daemon & Compose validation
  const daemonUp = isDockerDaemonRunning();
  record(
    "Docker",
    "Daemon availability",
    daemonUp ? "PASS" : "BLOCKED",
    daemonUp ? "running" : "Docker daemon unreachable",
  );

  if (daemonUp) {
    const cfgBase = runCommand("docker", ["compose", "-f", "compose.yaml", "config", "--quiet"]);
    const cfgDev = runCommand("docker", [
      "compose",
      "-f",
      "compose.yaml",
      "-f",
      "compose.dev.yaml",
      "config",
      "--quiet",
    ]);
    const cfgTest = runCommand("docker", [
      "compose",
      "-f",
      "compose.test.yaml",
      "config",
      "--quiet",
    ]);
    record(
      "Docker",
      "Compose configuration validity",
      cfgBase.status === 0 && cfgDev.status === 0 && cfgTest.status === 0 ? "PASS" : "FAIL",
      `base=${cfgBase.status === 0} dev=${cfgDev.status === 0} test=${cfgTest.status === 0}`,
    );

    const running = getComposeRunningServices();
    const hostDevActive = fs.existsSync(PID_FILE);
    const mode =
      running.includes("proxy") && running.includes("api-a") && running.includes("web")
        ? "FULL DOCKER"
        : hostDevActive
          ? "HOST DEV"
          : running.length > 0
            ? "INFRA ONLY"
            : "STOPPED";
    record("Runtime", "Active execution mode", "PASS", mode);

    // Check PostgreSQL & Redis inside Compose
    if (running.includes("postgres")) {
      const pgCheck = runCommand("docker", [
        "compose",
        "exec",
        "-T",
        "postgres",
        "pg_isready",
        "-U",
        env.POSTGRES_USER || "krikbuzz",
        "-d",
        env.POSTGRES_DB || "krikbuzz_live",
      ]);
      record(
        "Infrastructure",
        "PostgreSQL connectivity",
        pgCheck.status === 0 ? "PASS" : "FAIL",
        pgCheck.status === 0 ? "accepting connections" : "not ready",
      );
    } else {
      record(
        "Infrastructure",
        "PostgreSQL connectivity",
        "NOT RUN",
        "postgres container not running",
      );
    }

    if (running.includes("redis")) {
      const redisCheck = runCommand("docker", [
        "compose",
        "exec",
        "-T",
        "redis",
        "redis-cli",
        "ping",
      ]);
      record(
        "Infrastructure",
        "Redis connectivity",
        redisCheck.status === 0 && redisCheck.stdout.trim() === "PONG" ? "PASS" : "FAIL",
        redisCheck.stdout.trim() || "no response",
      );
    } else {
      record("Infrastructure", "Redis connectivity", "NOT RUN", "redis container not running");
    }

    // Check endpoints according to active mode
    if (mode === "FULL DOCKER") {
      const proxyPort = env.PROXY_PORT || "8080";
      const h = await waitForHttp(`http://127.0.0.1:${proxyPort}/api/health`, {
        timeoutMs: 5000,
        matchBody: (body) => body.trim() === '{"status":"ok"}',
      });
      const r = await waitForHttp(`http://127.0.0.1:${proxyPort}/api/health/ready`, {
        timeoutMs: 5000,
        matchBody: (body) => body.trim() === '{"status":"ready"}',
      });
      const w = await waitForHttp(`http://127.0.0.1:${proxyPort}/`, {
        timeoutMs: 5000,
        matchBody: (body) => body.includes("Krikbuzz Live"),
      });
      record(
        "App",
        "API health (via proxy)",
        h.ok ? "PASS" : "FAIL",
        h.ok ? '{"status":"ok"}' : h.error,
      );
      record(
        "App",
        "API readiness (via proxy)",
        r.ok ? "PASS" : "FAIL",
        r.ok ? '{"status":"ready"}' : r.error,
      );
      record(
        "App",
        "Frontend (via proxy)",
        w.ok ? "PASS" : "FAIL",
        w.ok ? "HTTP 200 Krikbuzz Live" : w.error,
      );
    } else if (mode === "HOST DEV") {
      const apiPort = env.API_PORT || "4000";
      const webPort = env.WEB_PORT || "3000";
      const h = await waitForHttp(`http://127.0.0.1:${apiPort}/api/health`, {
        timeoutMs: 5000,
        matchBody: (body) => body.trim() === '{"status":"ok"}',
      });
      const r = await waitForHttp(`http://127.0.0.1:${apiPort}/api/health/ready`, {
        timeoutMs: 5000,
        matchBody: (body) => body.trim() === '{"status":"ready"}',
      });
      const w = await waitForHttp(`http://127.0.0.1:${webPort}/`, { timeoutMs: 5000 });
      record(
        "App",
        "API health (host)",
        h.ok ? "PASS" : "FAIL",
        h.ok ? '{"status":"ok"}' : h.error,
      );
      record(
        "App",
        "API readiness (host)",
        r.ok ? "PASS" : "FAIL",
        r.ok ? '{"status":"ready"}' : r.error,
      );
      record("App", "Frontend (host)", w.ok ? "PASS" : "FAIL", w.ok ? "HTTP 200" : w.error);
    } else {
      record("App", "API health", "NOT RUN", "stack stopped");
      record("App", "API readiness", "NOT RUN", "stack stopped");
      record("App", "Frontend accessibility", "NOT RUN", "stack stopped");
    }
  } else {
    record("Docker", "Compose configuration validity", "BLOCKED", "daemon not running");
    record("Infrastructure", "PostgreSQL connectivity", "BLOCKED", "daemon not running");
    record("Infrastructure", "Redis connectivity", "BLOCKED", "daemon not running");
    record("App", "API health", "BLOCKED", "daemon not running");
    record("App", "API readiness", "BLOCKED", "daemon not running");
    record("App", "Frontend accessibility", "BLOCKED", "daemon not running");
  }

  const counts = {
    PASS: results.filter((r) => r.status === "PASS").length,
    FAIL: results.filter((r) => r.status === "FAIL").length,
    BLOCKED: results.filter((r) => r.status === "BLOCKED").length,
    "NOT RUN": results.filter((r) => r.status === "NOT RUN").length,
  };

  console.log("\nSummary:", JSON.stringify(counts));
  if (counts.FAIL > 0 || counts.BLOCKED > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("verify:setup failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
