import { execFileSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const [mode, project, source] = process.argv.slice(2);
assert(/^kr15_[a-z0-9]{6,16}$/.test(project));
assert(/^kr15[a-z]+$/.test(source));
const container = project + "-postgres-test-1";
const docker = (args, input) =>
  execFileSync("docker", args, { input, timeout: 90000, maxBuffer: 128 * 1024 * 1024 });
const inspect = (id) => JSON.parse(docker(["inspect", id]))[0];
const pg = inspect(container);
assert.equal(pg.Config.Labels["com.docker.compose.project"], project);
assert.equal(pg.Config.Labels["com.docker.compose.service"], "postgres-test");
assert.equal(pg.Mounts.length, 1);
const volume = pg.Mounts[0].Name;
assert.equal(volume, project + "_pg");
assert.equal(
  JSON.parse(docker(["volume", "inspect", volume]))[0].Labels["com.docker.compose.project"],
  project,
);
const exec = (args, input) => docker(["exec", "-i", pg.Id, ...args], input);
const sql = (query, db = source) =>
  String(
    exec(["psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-U", "krikbuzz_test", "-d", db, "-c", query]),
  ).trim();
assert.equal(sql("select current_database()"), source);
const record = (data) => console.log(JSON.stringify({ utc: new Date(), project, source, ...data }));
const sha = (data) => createHash("sha256").update(data).digest("hex");
if (mode === "observe") {
  const until = performance.now() + Number(process.argv[5] ?? 900) * 1000;
  for (;;) {
    record({
      outbox: sql(
        "select destination,kind,count(*),count(*) filter(where next_retry<=now()),max(attempts),max(extract(epoch from now()-created_at)) from outbox_events where published_at is null group by 1,2 order by 1,2",
      ),
      commentary: sql(
        "select status,count(*),max(extract(epoch from now()-created_at)) from commentaries group by status",
      ),
      seq: sql("select last_seq from match_state where match_id='demo'"),
      spend: null,
    });
    if (performance.now() >= until) break;
    await wait(15000);
  }
} else if (mode === "restore") {
  const digest = (db) => {
    const tables = sql(
      "select tablename from pg_tables where schemaname='public' order by 1",
      db,
    ).split("\n");
    assert(tables.includes("balls") && tables.includes("_prisma_migrations"));
    const result = sql(
      tables
        .map((t) => {
          assert(/^\w+$/.test(t));
          return `select '${t}',count(*),sha256(convert_to(coalesce(string_agg(row_to_json(r)::text,'' order by row_to_json(r)::text),''),'UTF8')) from "${t}" r`;
        })
        .join(" union all "),
      db,
    );
    return {
      sha: sha(result),
      rows: result.split("\n").map((x) => x.split("|").slice(0, 2)),
      H: sql("select last_seq from match_state where match_id='demo'", db),
    };
  };
  const target = "restore_" + randomUUID().replaceAll("-", "");
  const before = digest(source);
  assert(Number(before.H) > 0);
  const start = performance.now();
  const dump = exec(["pg_dump", "-U", "krikbuzz_test", "-Fc", source]);
  const middle = performance.now();
  exec(["createdb", "-U", "krikbuzz_test", "-T", "template0", target]);
  assert.equal(sql("select count(*) from pg_tables where schemaname='public'", target), "0");
  exec(["pg_restore", "-e", "-U", "krikbuzz_test", "-d", target], dump);
  const end = performance.now();
  const after = digest(target);
  record({
    target,
    before,
    after,
    dumpSha: sha(dump),
    backupMs: middle - start,
    restoreMs: end - middle,
    validationMs: performance.now() - end,
  });
  assert.deepEqual(after, before);
  const port = pg.NetworkSettings.Ports["5432/tcp"][0];
  assert.equal(port.HostIp, "127.0.0.1");
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, port.HostPort);
  assert.equal(url.pathname, "/" + source);
  url.pathname = "/" + target;
  execFileSync(process.execPath, ["scripts/verification/verify-match-reconciliation.mjs"], {
    env: { ...process.env, DATABASE_URL: url.href },
    stdio: "inherit",
    timeout: 30000,
  });
  const { createPrismaClient, commitNextDelivery } =
    await import("../../../packages/database/dist/index.js");
  const db = createPrismaClient({ connectionString: url.href });
  try {
    const result = await commitNextDelivery(db, { matchId: "demo", trigger: "test" });
    assert.equal(result.seq, Number(after.H) + 1);
    record({ resumed: result.seq });
  } finally {
    await db.$disconnect();
  }
} else throw Error("choose observe or restore");
