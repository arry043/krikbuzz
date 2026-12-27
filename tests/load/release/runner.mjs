import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { isDeepStrictEqual } from "node:util";
import { hash, offline } from "./analyze.mjs";
import { boundary, history } from "./reference.mjs";
const WS = createRequire(new URL("../../../apps/api/package.json", import.meta.url))("ws");
const [mode, arg, path] = process.argv.slice(2);
const env = process.env;
const local = mode === "local" || mode === "extended" || mode === "local-reconnect";
const origin = local ? env.CONTROL_URL : env.RELEASE_ORIGIN;
const directory = "tmp/phase-16/" + mode + "-" + randomUUID();
const save = (file, data) =>
  writeFileSync(
    directory + "/" + file,
    typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n",
    { flag: "wx" },
  );
async function get(route) {
  const response = await fetch(origin + "/api/" + route, {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200);
  return response.json();
}
function report(dir) {
  const { receipts, ...metrics } = offline(dir);
  // Offline transport evidence alone can never certify deployment or browser identity.
  const verdict = metrics.measurement === "FAIL" ? "FAIL" : "BLOCKED";
  return { verdict, metrics, receipts };
}
async function main() {
  if (mode === "analyze") {
    assert(arg === "--run-dir" && path);
    const { verdict, metrics } = report(path);
    process.stdout.write(JSON.stringify({ verdict, metrics }) + "\n");
    process.exitCode = verdict === "FAIL" ? 1 : 2;
    return;
  }
  assert(
    ["local", "extended", "local-reconnect", "public", "preflight", "reconnect"].includes(mode) &&
      !arg,
    "invalid arguments",
  );
  if (local)
    assert(
      /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) && env.CONTROL_PROJECT?.startsWith("kr15_"),
      "isolated loopback target required",
    );
  else
    assert(
      origin === "https://krikbuzz.arrry.in" && env.AUTHORIZED_ORIGIN === origin,
      "confirmed authorized public origin required",
    );
  const identity = () => JSON.parse(readFileSync(env.RELEASE_RECORD));
  if (!local) {
    const r = identity();
    assert(
      r.origin === origin &&
        /^[a-f0-9]{40}$/.test(r.sha) &&
        r.sha === env.APP_SHA &&
        r.primary === env.PGSERVICE &&
        r.region &&
        r.signedOutEvidence &&
        r.rollbackDigest &&
        r.frozen === true,
      "unverified deployment",
    );
  }
  assert(env.PGSERVICE && env.PGSERVICEFILE, "read-only PostgreSQL service required");
  assert(/^[a-f0-9]{40}$/.test(env.APP_SHA), "candidate SHA required");
  const reconnect = mode.endsWith("reconnect");
  const profiles = {
    smoke: [10, 120],
    extension: [100, 900],
    stress: [500, 600],
    soak: [50, 3600],
  };
  if (mode === "extended")
    assert(Object.hasOwn(profiles, env.PROFILE) && env.CAPACITY_APPROVED === env.CONTROL_PROJECT);
  const [count, seconds] =
    mode === "extended"
      ? [
          Number(env.CLIENTS ?? profiles[env.PROFILE][0]),
          Number(env.SECONDS_TO_RUN ?? profiles[env.PROFILE][1]),
        ]
      : mode === "preflight" || reconnect
        ? [1, 8]
        : [50, 600];
  assert(
    Number.isInteger(count) &&
      count >= 1 &&
      count <= 500 &&
      Number.isInteger(seconds) &&
      seconds >= 8 &&
      seconds <= 3600,
  );
  const ppm = Number(env.CLOCK_DRIFT_PPM);
  assert(ppm > 0 && ppm <= 1000);
  mkdirSync(directory, { recursive: true });
  process.stdout.write(directory + "\n");
  const started = new Date();
  const deployment = local ? null : identity();
  save("start.json", {
    appSha: env.APP_SHA,
    project: env.CONTROL_PROJECT,
    mode,
    origin,
    count,
    seconds,
    ppm,
    started,
    deployment,
  });
  const output = createWriteStream(directory + "/frames.jsonl", { flags: "wx" });
  const lag = monitorEventLoopDelay();
  lag.enable();
  const clients = [],
    sockets = [],
    probes = [],
    resources = [];
  let countRows = 0,
    failure = false,
    closing = false;
  output.on("error", () => {
    failure = true;
  });
  function emit(row) {
    if (output.writableLength > 8e6) {
      failure = true;
      return;
    }
    output.write(JSON.stringify({ ...row, ordinal: ++countRows }) + "\n");
  }
  async function connect(since) {
    const id = clients.length + 1;
    const c = { id, since, connection: randomUUID() };
    clients.push(c);
    const ws = new WS(origin.replace(/^http/, "ws") + "/ws?matchId=demo&since=" + since, {
      handshakeTimeout: 10000,
      headers: { "X-Request-Id": c.connection },
    });
    sockets.push(ws);
    ws.on("upgrade", (r) => {
      c.open = performance.now();
      c.upgrade = r.statusCode;
      c.hub = r.headers["x-instance-id"];
    });
    ws.on("message", (data) => {
      const wall = Date.now(),
        mono = performance.now();
      let f;
      try {
        f = JSON.parse(data.toString());
      } catch {
        f = null;
      }
      const row = { id, wall, mono, type: f?.type, live: !!c.sync };
      if (!f || typeof f.type !== "string" || (f.matchId && f.matchId !== "demo")) {
        row.type = "invalid";
        failure = true;
      }
      if (f?.type === "ball") {
        row.ball = f;
        row.wire = data.toString();
        c.last = f.seq;
        if (!c.sync) c.replayed = (c.replayed || 0) + 1;
      }
      if (f?.type === "sync_complete") {
        if (c.sync || f.matchId !== "demo" || f.lastSeq !== (c.last ?? since)) {
          failure = true;
          row.type = "replay";
        }
        c.sync = mono;
        c.watermark = f.lastSeq;
        row.lastSeq = f.lastSeq;
      }
      emit(row);
    });
    ws.on("error", () => {
      failure = true;
      emit({ id, type: "error", wall: Date.now(), mono: performance.now() });
    });
    ws.on("close", (code) => {
      c.close = performance.now();
      c.code = code;
      if (!closing && !c.intentional) {
        failure = true;
        emit({ id, type: "close", code, wall: Date.now(), mono: c.close });
      }
    });
    const deadline = performance.now() + 15000;
    while (!c.sync && !failure && performance.now() < deadline) await wait(25);
    assert(
      c.sync && c.upgrade === 101 && ["api-a", "api-b"].includes(c.hub) && !failure,
      "startup",
    );
    return c;
  }
  const probe = async () => {
    const p = await boundary();
    probes.push(p);
    resources.push({
      at: p.c3,
      rss: process.memoryUsage().rss,
      cpu: process.cpuUsage(),
      maxLagMs: lag.max / 1e6,
    });
    lag.reset();
    return p;
  };
  let result, first, other;
  try {
    assert.deepEqual(await get("health"), { status: "ok" });
    const snap = await get("matches/demo");
    assert(snap.simulated === true && Number.isSafeInteger(snap.lastSeq));
    await probe();
    // Keep mismatched sockets open briefly so least_conn can route to the other hub.
    async function selectHub(cursor, desired) {
      const extra = [];
      for (let attempt = 0; attempt < 6; attempt++) {
        const c = await connect(cursor);
        if (!desired || c.hub === desired) {
          for (const x of extra) {
            x.intentional = true;
            const ws = sockets[x.id - 1];
            ws.close();
            await once(ws, "close");
          }
          return c;
        }
        extra.push(c);
      }
      throw new Error("requested hub unavailable");
    }
    if (reconnect) first = await selectHub(snap.lastSeq, env.FROM_HUB);
    else await Promise.all(Array.from({ length: count }, () => connect(snap.lastSeq)));
    if (count > 1) assert.equal(new Set(clients.map((c) => c.hub)).size, 2);
    await wait(5500);
    if (reconnect) {
      assert(first.last > first.watermark);
      first.intentional = true;
      sockets[first.id - 1].close();
      await once(sockets[first.id - 1], "close");
      await wait(30000);
      other = await selectHub(first.last, first.hub === "api-a" ? "api-b" : "api-a");
      assert(
        other.hub !== first.hub && other.watermark >= first.last + 3 && other.last > first.last,
        "opposite hub required",
      );
    }
    const begin = await probe(),
      start = begin.mono,
      S = begin.seq;
    while (performance.now() < start + seconds * 1000) {
      await wait(Math.min(20000, start + seconds * 1000 - performance.now()));
      assert(!failure, "capture interrupted");
      if (performance.now() < start + seconds * 1000) await probe();
    }
    const finish = await probe(),
      end = finish.mono,
      E = finish.seq;
    await wait(15010);
    const stop = performance.now();
    closing = true;
    await Promise.all(
      sockets
        .filter((s) => s.readyState === 1)
        .map((s) => {
          s.close(1000);
          return once(s, "close");
        }),
    );
    await probe();
    assert(!failure && clients.every((c) => c.close), "incomplete lifecycle");
    const low = reconnect ? first.last : S;
    if (reconnect) assert(E > other.watermark, "no live continuation");
    const ledger = await history(low, E);
    const rest = (await get("matches/demo/balls?since=" + low)).balls.filter((b) => b.seq <= E);
    if (!local) assert.deepEqual(identity(), deployment);
    result = {
      S: low,
      E,
      ledger,
      rest,
      start,
      end,
      stop,
      ppm,
      clients,
      probes,
      resources,
      complete: true,
      appSha: env.APP_SHA,
      cohort: count,
      seconds,
      origin,
      mode,
    };
  } finally {
    closing = true;
    for (const s of sockets) s.terminate();
    lag.disable();
    output.end();
    if (!output.destroyed) await once(output, "finish");
    save("connections.json", clients);
    save("samples.json", { probes, resources, failure });
  }
  const data = readFileSync(directory + "/frames.jsonl", "utf8");
  save("manifest.json", { ...result, count: countRows, digest: hash(data) });
  if (count === 1) {
    const rows = data
      .trim()
      .split("\n")
      .map((x) => JSON.parse(x));
    for (const c of reconnect ? [other] : clients) {
      const got = rows
        .filter(
          (x) =>
            x.id === c.id &&
            x.ball &&
            (reconnect || x.ball.seq > result.S) &&
            x.ball.seq <= result.E,
        )
        .map((x) => x.ball);
      assert(
        got.length > 0 &&
          isDeepStrictEqual(got, result.ledger.slice(1, -1)) &&
          isDeepStrictEqual(got, result.rest),
        "recovery or profile mismatch",
      );
    }
    save("diagnostic.json", {
      clients: count,
      matched: result.rest.length,
      S: result.S,
      E: result.E,
      from: first?.hub,
      to: other?.hub,
      replayed: other?.replayed,
      live: other ? result.E - other.watermark : undefined,
    });
    return;
  }
  const { verdict, metrics, receipts } = report(directory);
  save("receipts.json", receipts);
  save("verdict.json", { verdict, metrics });
  save(
    "report.md",
    `# ${mode} · measurement ${metrics.measurement} · public release ${verdict}\n\n${metrics.unique} of ${metrics.expected} unique pairs. Maximum generation gap ${metrics.maxGap} ms. See verdict.json for anomalies and clock bounds.\n`,
  );
  process.exitCode = verdict === "FAIL" ? 1 : local ? 0 : 2;
}
main().catch((error) => {
  process.stderr.write(
    (error.code || error.name) +
      " " +
      (error.code === "ERR_ASSERTION" ? error.message.slice(0, 120) : "capture unavailable") +
      "\n",
  );
  process.exitCode = 2;
});
