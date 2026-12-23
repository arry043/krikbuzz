import crypto from "node:crypto";

import { checkDockerOrExit, runCommand, waitForComposeHealth } from "../utilities/lib.mjs";

const TEST_COMPOSE = ["-f", "compose.test.yaml", "-p", "krikbuzz-test"];
const token = `phase00-${crypto.randomBytes(6).toString("hex")}`;

function runCompose(args, opts = {}) {
  const res = runCommand("docker", ["compose", ...TEST_COMPOSE, ...args], opts);
  if (res.status !== 0 && !opts.allowFail) {
    console.error(`Command failed: docker compose ${args.join(" ")}`);
    if (res.stderr) console.error(res.stderr);
    throw new Error(`docker compose ${args[0]} failed`);
  }
  return res;
}

async function main() {
  checkDockerOrExit();
  console.log("KRIKBUZZ LIVE — Isolated Persistence Verification (project: krikbuzz-test)\n");

  try {
    console.log("1. Starting isolated test PostgreSQL & Redis...");
    runCompose(["up", "-d"], { stdio: "inherit" });

    const [pgReady, redisReady] = await Promise.all([
      waitForComposeHealth(TEST_COMPOSE, "postgres-test", 45_000),
      waitForComposeHealth(TEST_COMPOSE, "redis-test", 45_000),
    ]);
    if (!pgReady || !redisReady) {
      throw new Error(`Test services failed health check (pg=${pgReady}, redis=${redisReady})`);
    }

    // ---- PostgreSQL Persistence ----
    console.log("\n2. PostgreSQL: creating table & inserting verification record...");
    runCompose([
      "exec",
      "-T",
      "postgres-test",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "krikbuzz_test",
      "-d",
      "krikbuzz_test",
      "-c",
      `CREATE TABLE IF NOT EXISTS _phase00_persistence_check (id TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); INSERT INTO _phase00_persistence_check (id) VALUES ('${token}');`,
    ]);

    console.log("3. PostgreSQL: restarting isolated container...");
    runCompose(["restart", "postgres-test"], { stdio: "inherit" });
    if (!(await waitForComposeHealth(TEST_COMPOSE, "postgres-test", 45_000))) {
      throw new Error("postgres-test did not become healthy after restart");
    }

    const pgVerify = runCompose([
      "exec",
      "-T",
      "postgres-test",
      "psql",
      "-t",
      "-A",
      "-U",
      "krikbuzz_test",
      "-d",
      "krikbuzz_test",
      "-c",
      `SELECT id FROM _phase00_persistence_check WHERE id = '${token}';`,
    ]);
    const pgFound = pgVerify.stdout.trim();
    if (pgFound !== token) {
      throw new Error(`PostgreSQL persistence FAILED (expected ${token}, got "${pgFound}")`);
    }
    console.log(`   PASS — Record '${token}' survived PostgreSQL restart.`);

    console.log("4. PostgreSQL: cleaning up verification table...");
    runCompose([
      "exec",
      "-T",
      "postgres-test",
      "psql",
      "-U",
      "krikbuzz_test",
      "-d",
      "krikbuzz_test",
      "-c",
      "DROP TABLE IF EXISTS _phase00_persistence_check;",
    ]);

    // ---- Redis Persistence ----
    const redisKey = `phase00:persistence:${token}`;
    console.log("\n5. Redis: writing verification key and forcing persistence...");
    runCompose(["exec", "-T", "redis-test", "redis-cli", "SET", redisKey, token]);
    runCompose(["exec", "-T", "redis-test", "redis-cli", "SAVE"]);

    console.log("6. Redis: restarting isolated container...");
    runCompose(["restart", "redis-test"], { stdio: "inherit" });
    if (!(await waitForComposeHealth(TEST_COMPOSE, "redis-test", 45_000))) {
      throw new Error("redis-test did not become healthy after restart");
    }

    const redisVerify = runCompose(["exec", "-T", "redis-test", "redis-cli", "GET", redisKey]);
    const redisFound = redisVerify.stdout.trim();
    if (redisFound !== token) {
      throw new Error(`Redis persistence FAILED (expected ${token}, got "${redisFound}")`);
    }
    console.log(`   PASS — Key '${redisKey}' survived Redis restart.`);

    console.log("7. Redis: deleting verification key...");
    runCompose(["exec", "-T", "redis-test", "redis-cli", "DEL", redisKey]);
  } finally {
    console.log("\n8. Tearing down isolated krikbuzz-test stack and test volumes...");
    runCompose(["down", "--volumes", "--remove-orphans"], { stdio: "inherit", allowFail: true });
  }

  console.log("\nPersistence verification PASSED.");
}

main().catch((err) => {
  console.error(
    "Persistence verification FAILED:",
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
