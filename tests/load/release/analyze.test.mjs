import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "./analyze.mjs";
import { catalogue, merge } from "../../../scripts/verification/release/register.mjs";
import { readFileSync } from "node:fs";

function fixture() {
  const clients = Array.from({ length: 50 }, (_, id) => ({
    id,
    hub: id % 2 ? "api-a" : "api-b",
    upgrade: 101,
    open: 5,
    sync: 10,
  }));
  const ledger = Array.from({ length: 242 }, (_, i) => ({
    seq: i + 1,
    type: "ball",
    matchId: "demo",
    cycleId: 1,
    innings: 1,
    score: {},
    timestamp: new Date(i * 2500).toISOString(),
  }));
  const probes = Array.from({ length: 32 }, (_, i) => {
    const mono = i * 20000;
    return { mono, c0: mono - 2, c3: mono, s1: mono - 1, s2: mono - 1 };
  });
  const rest = ledger.slice(1, -1);
  const rows = rest.flatMap((ball) =>
    clients.map(({ id }) => {
      const wall = Date.parse(ball.timestamp) + 30;
      return { id, wall, mono: wall, live: true, type: "ball", ball };
    }),
  );
  return {
    run: {
      S: 1,
      E: 241,
      start: 100,
      end: 600100,
      stop: 615101,
      complete: true,
      clients,
      ledger,
      probes,
      ppm: 100,
      rest,
    },
    rows,
  };
}
for (const issue of [
  "clean",
  "missing",
  "duplicate",
  "reversed",
  "delayed",
  "foreign",
  "disconnect",
  "clock",
  "gap",
  "short",
]) {
  test(issue, () => {
    const { run, rows } = fixture();
    if (issue === "missing") rows.shift();
    if (issue === "duplicate") rows.unshift({ ...rows[0] });
    if (issue === "reversed") [rows[0], rows[50]] = [rows[50], rows[0]];
    if (issue === "delayed") {
      rows[0].wall += 970;
      rows[0].mono += 970;
    }
    if (issue === "foreign") rows[0].ball = { ...rows[0].ball, matchId: "other" };
    if (issue === "disconnect") rows.push({ ...rows[0], type: "close" });
    if (issue === "gap") run.ledger[0].timestamp = new Date(-501).toISOString();
    if (issue === "short") run.end--;
    run.count = rows.length;
    rows.forEach((r, i) => (r.ordinal = i + 1));
    if (issue === "clock") {
      rows[0].wall += 500;
      assert.throws(() => analyze(run, rows), /clock step/);
      return;
    }
    const result = analyze(run, rows);
    assert.equal(result.measurement, issue === "clean" ? "PASS" : "FAIL");
    if (issue === "delayed") assert.equal(result.violations.length, 1);
  });
}
test("catalogue rejects scope drift, duplicate or unsupported attempts", () => {
  const text = readFileSync("TESTING_STRATEGY.md", "utf8");
  const cases = catalogue(text);
  assert.throws(() => catalogue(text.replace("| AUTH-002 |", "| AUTH-001 |")));
  const appSha = "a".repeat(40);
  const row = {
    id: "AUTH-001",
    appSha,
    attempt: 1,
    status: "NOT RUN",
    observed: "pending",
    environment: "local",
    utc: new Date().toISOString(),
    runId: "test",
  };
  assert.throws(() => merge(cases, { appSha }, [row, row]));
  assert.throws(() => merge(cases, { appSha }, [{ ...row, status: "PASS" }]));
  assert.equal(merge(cases, { appSha }, [row]).length, 510);
});
