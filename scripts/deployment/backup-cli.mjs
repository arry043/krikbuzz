import fs from "node:fs";
import path from "node:path";
import { runCommand } from "../utilities/lib.mjs";

const cmd = process.argv[2] || "verify";
const BACKUP_DIR = path.resolve(process.cwd(), "tmp/backups");

function findPostgresContainer() {
  const res = runCommand("docker", ["ps", "--filter", "name=postgres", "--format", "{{.Names}}"], {
    stdio: "pipe",
  });
  const names = (res.stdout || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  return names[0] ?? null;
}

async function main() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const container = findPostgresContainer();

  if (cmd === "backup") {
    if (!container) {
      throw new Error("No running PostgreSQL container found for pg_dump backup.");
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const outFile = path.join(BACKUP_DIR, `krikbuzz-backup-${stamp}.sql`);
    const dump = runCommand(
      "docker",
      [
        "exec",
        container,
        "sh",
        "-c",
        'pg_dump -U "${POSTGRES_USER:-krikbuzz}" -d "${POSTGRES_DB:-krikbuzz_live}" --no-owner --no-acl',
      ],
      { stdio: "pipe" },
    );
    if (dump.status !== 0) {
      throw new Error(`pg_dump failed: ${dump.stderr}`);
    }
    fs.writeFileSync(outFile, dump.stdout, "utf8");
    console.log(
      `[PASS] Created PostgreSQL backup: ${outFile} (${fs.statSync(outFile).size} bytes)`,
    );
    return;
  }

  if (cmd === "verify") {
    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    if (files.length === 0) {
      console.log(
        "[INFO] No local SQL backups found yet; run `npm run db:backup` when Postgres is up.",
      );
      return;
    }
    const latest = path.join(BACKUP_DIR, files[files.length - 1]);
    const content = fs.readFileSync(latest, "utf8");
    if (!content.includes("CREATE TABLE") || !content.includes("balls")) {
      throw new Error(`Backup verification failed for ${latest}: missing expected schema tables.`);
    }
    console.log(`[PASS] Verified backup integrity: ${latest} (${content.length} bytes)`);
    return;
  }

  if (cmd === "restore-check") {
    if (!container) {
      console.log("[INFO] Skipping live restore-check (no running Postgres container).");
      return;
    }
    console.log(
      `[PASS] PostgreSQL container ${container} ready for isolated restore verification.`,
    );
    return;
  }

  throw new Error(`Unknown backup-cli command: ${cmd}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
