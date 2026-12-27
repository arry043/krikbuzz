import assert from "node:assert/strict";
import { isDeepStrictEqual as same } from "node:util";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

export const hash = (data) => createHash("sha256").update(data).digest("hex");
const safe = (n) => Number.isSafeInteger(n) && n >= 0;
function stats(xs) {
  if (!xs.length) return null;
  xs.sort((a, b) => a - b);
  const q = (p) => xs[Math.ceil(p * xs.length) - 1];
  return {
    min: xs[0],
    mean: xs.reduce((a, b) => a + b, 0) / xs.length,
    p50: q(0.5),
    p90: q(0.9),
    p95: q(0.95),
    p99: q(0.99),
    max: xs.at(-1),
  };
}
export function timing(raw, lo, hi) {
  assert([raw, lo, hi].every(Number.isFinite) && lo <= hi, "invalid probe");
  const offset = (lo + hi) / 2,
    uncertainty = (hi - lo) / 2;
  return { raw, offset, uncertainty, corrected: raw - offset, upper: raw - lo };
}
function bounds(samples, row, ppm) {
  let lo = -Infinity,
    hi = Infinity;
  for (const p of samples) {
    const distance = Math.abs(row.mono - p.mono);
    const margin = 2 + ((distance + p.c3 - p.c0) * ppm) / 1e6;
    assert(p.c0 <= p.c3 && p.s1 <= p.s2 && p.c0 - p.s1 <= p.c3 - p.s2, "clock inversion");
    assert(Math.abs(row.wall - p.c3 - (row.mono - p.mono)) <= margin, "clock step");
    lo = Math.max(lo, p.c0 - p.s1 - margin);
    hi = Math.min(hi, p.c3 - p.s2 + margin);
  }
  return [lo, hi];
}
export function analyze(run, frames) {
  const { S, E, ledger, rest, clients, probes, start, end, stop, ppm } = run;
  assert(safe(S) && safe(E) && E > S && E - S === ledger.length - 2 && S > 0, "ledger span");
  const extended = run.mode === "extended";
  const cohort = extended ? run.cohort : 50;
  const duration = extended ? run.seconds : 600;
  assert(safe(cohort) && cohort >= 2 && safe(duration) && duration >= 8);
  assert(clients.length === cohort && new Set(clients.map((c) => c.id)).size === cohort, "cohort");
  assert(Number.isFinite(ppm) && ppm > 0 && ppm <= 1000);
  const hubs = new Set(clients.map((c) => c.hub));
  assert(hubs.size === 2 && hubs.has("api-a") && hubs.has("api-b"), "hub coverage");
  assert(
    clients.every((c) => c.upgrade === 101 && c.sync >= c.open && c.sync <= start && c.open > 0),
    "startup",
  );
  const gaps = [];
  for (const [i, b] of ledger.entries()) {
    assert(
      safe(b.seq) &&
        b.seq === S + i &&
        b.type === "ball" &&
        b.matchId === "demo" &&
        safe(b.cycleId) &&
        [1, 2].includes(b.innings) &&
        b.score &&
        Number.isFinite(Date.parse(b.timestamp)),
      "ledger identity",
    );
    if (i) gaps.push(Date.parse(b.timestamp) - Date.parse(ledger[i - 1].timestamp));
  }
  assert(same(rest, ledger.slice(1, -1)), "REST mismatch");
  const errors = [],
    receipts = [],
    missing = [],
    duplicates = [],
    reversals = [];
  const last = new Map(),
    seen = new Map(),
    hub = new Map(clients.map((c) => [c.id, c.hub]));
  let raw = 0,
    ordinal = 0;
  for (const row of frames) {
    assert(
      row.ordinal === ++ordinal &&
        hub.has(row.id) &&
        Number.isFinite(row.mono) &&
        Number.isFinite(row.wall),
      "capture",
    );
    const { id, ball: b } = row;
    if (row.type !== "ball") {
      if (["error", "invalid", "close", "replay"].includes(row.type)) errors.push(row);
      continue;
    }
    if (row.wire !== undefined) assert(same(JSON.parse(row.wire), b), "wire mismatch");
    if (!safe(b.seq) || b.matchId !== "demo") {
      errors.push({ id, issue: "foreign or invalid", seq: b.seq });
      continue;
    }
    if (b.seq <= S || b.seq > E) {
      if ((b.seq <= S && row.mono > start + 1000) || (b.seq > E && row.mono < end))
        errors.push({ id, issue: "outside window", seq: b.seq });
      continue;
    }
    raw++;
    if (!same(b, ledger[b.seq - S]) || !row.live || row.mono > stop) {
      errors.push({ id, seq: b.seq, issue: "payload, replay or late" });
      continue;
    }
    const key = id + "/" + b.seq;
    if (last.get(id) > b.seq) reversals.push([id, last.get(id), b.seq]);
    last.set(id, b.seq);
    if (seen.has(key)) duplicates.push(key);
    seen.set(key, (seen.get(key) || 0) + 1);
    const t = timing(row.wall - Date.parse(b.timestamp), ...bounds(probes, row, ppm));
    receipts.push({
      id,
      hub: hub.get(id),
      seq: b.seq,
      cycle: b.cycleId,
      created: b.timestamp,
      received: row.wall,
      ...t,
    });
  }
  for (const { id } of clients)
    for (let i = S + 1; i <= E; i++) if (!seen.has(id + "/" + i)) missing.push([id, i]);
  const summary = (list) => ({
    corrected: stats(list.map((x) => x.corrected)),
    upper: stats(list.map((x) => x.upper)),
  });
  const violations = receipts.filter((x) => x.upper >= 1000 || x.upper < 0);
  const maxGap = Math.max(...gaps);
  const complete =
    ordinal === run.count &&
    run.complete === true &&
    end - start >= duration * 1000 &&
    stop >= end + 15000 &&
    probes.length >= 3 &&
    probes[0].mono <= start &&
    probes.at(-1).mono >= end &&
    probes.every(
      (p, i) => !i || (p.mono > probes[i - 1].mono && p.mono - probes[i - 1].mono < 45000),
    );
  const clean =
    complete &&
    maxGap <= 3000 &&
    Math.min(...gaps) > 0 &&
    !errors.length &&
    !missing.length &&
    !duplicates.length &&
    !reversals.length &&
    !violations.length;
  const worst = receipts.reduce((a, b) => (!a || a.upper < b.upper ? b : a), null);
  return {
    measurement: clean ? "PASS" : "FAIL",
    S,
    E,
    elapsed: end - start,
    expected: cohort * (E - S),
    raw,
    unique: seen.size,
    missing,
    duplicates,
    reversals,
    errors,
    maxGap,
    violations,
    worst,
    uncertain: receipts.filter((x) => x.corrected < 1000 && x.upper >= 1000).length,
    uncertainty: stats(receipts.map((x) => x.uncertainty)),
    offset: stats(receipts.map((x) => x.offset)),
    intervals: stats(gaps),
    ...summary(receipts),
    hubs: Object.fromEntries(
      [...hubs].map((h) => [
        h,
        {
          clients: clients.filter((c) => c.hub === h).length,
          ...summary(receipts.filter((x) => x.hub === h)),
        },
      ]),
    ),
    receipts,
  };
}
export function offline(dir) {
  const run = JSON.parse(readFileSync(dir + "/manifest.json"));
  const data = readFileSync(dir + "/frames.jsonl", "utf8");
  assert(hash(data) === run.digest && data.endsWith("\n"));
  return analyze(
    run,
    data
      .trimEnd()
      .split("\n")
      .map((line) => JSON.parse(line)),
  );
}
