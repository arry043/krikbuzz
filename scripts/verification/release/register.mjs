import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const counts = {
  AUTH: 25,
  ROLE: 15,
  ENG: 80,
  SIM: 30,
  WS: 40,
  REC: 25,
  PICK: 40,
  RANK: 20,
  CHAT: 25,
  MOD: 35,
  ASK: 60,
  AI: 25,
  PUSH: 15,
  PWA: 15,
  API: 30,
  UX: 30,
};
const read = (file) => readFileSync(file, "utf8");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const section = (s) =>
  s
    .slice(s.indexOf("### AUTH ·"))
    .split("\n## Phase-17 final-state addendum (27 December 2026)")[0]
    .trimEnd() + "\n";
export function catalogue(text, appendix) {
  const source = section(text.split("## 6. Case catalogue\n")[1]);
  if (appendix) assert.equal(source, section(appendix), "Appendix A drift");
  const cases = [];
  const suites = source.trimEnd().split(/^### /m).slice(1);
  assert.equal(suites.length, 16);
  for (const [i, body] of suites.entries()) {
    const [heading, blank, header, line, ...rows] = body.trim().split("\n");
    const suite = Object.keys(counts)[i];
    assert(
      heading.startsWith(suite + " · ") &&
        !blank &&
        header === "| ID | Exercise | Expected result |" &&
        line === "|---|---|---|",
    );
    assert.equal(rows.length, counts[suite]);
    for (const [j, row] of rows.entries()) {
      const [, id, exercise, expected] =
        /^\| ([A-Z]+-\d{3}) \| ([^|]+) \| ([^|]+) \|$/.exec(row) ?? [];
      assert.equal(id, suite + "-" + String(j + 1).padStart(3, "0"));
      cases.push({ id, suite, exercise, expected });
    }
  }
  assert.equal(new Set(cases.map((x) => x.id)).size, 510);
  // SHA-256 of normalized Appendix A starting at the first suite heading.
  assert.equal(
    digest(source),
    "c01bbceea222eee37bb78f288ba38b0b27c01c8b68cb53434c285b8429965fd1",
    "changed scope or expectation",
  );
  return cases;
}
export function merge(cases, manifest, attempts, load) {
  assert(/^[a-f0-9]{40}$/.test(manifest.appSha));
  const rows = new Map(cases.map((c) => [c.id, { ...c, status: "NOT RUN", attempt: 0 }]));
  const keys = new Set();
  for (const a of attempts) {
    const prev = rows.get(a.id);
    assert(
      prev && a.attempt === prev.attempt + 1 && a.runId && !keys.has(a.runId + "/" + a.id),
      "duplicate, unknown or missing attempt",
    );
    keys.add(a.runId + "/" + a.id);
    assert(
      ["PASS", "FAIL", "BLOCKED", "NOT RUN"].includes(a.status) &&
        a.appSha === manifest.appSha &&
        a.environment &&
        a.observed &&
        Number.isFinite(Date.parse(a.utc)),
    );
    if (a.status === "BLOCKED") assert(a.blocker && a.nextAction);
    if (["PASS", "FAIL"].includes(a.status)) {
      assert(/^[\w.-]+$/.test(a.artifactPath) && a.testSelector);
      const data = load(a.artifactPath);
      assert.equal(digest(data), manifest.files[a.artifactPath]);
      const proof = JSON.parse(data);
      const test = proof.tests[a.testSelector];
      assert(
        proof.appSha === a.appSha &&
          proof.runId === a.runId &&
          proof.command &&
          Number.isInteger(proof.exit) &&
          test?.status === a.status &&
          test.assertions[a.id] === a.observed,
      );
      if (a.status === "PASS")
        assert(proof.exit === 0 && proof.complete === true && proof.environment === a.environment);
    }
    if (prev.status === "FAIL" && a.status !== "FAIL")
      assert(a.status === "PASS" && a.resolution, "unresolved failure");
    rows.set(a.id, {
      ...prev,
      ...a,
      exercise: prev.exercise,
      expected: prev.expected,
      suite: prev.suite,
    });
  }
  assert.equal(rows.size, 510);
  return [...rows.values()];
}
const columns =
  "id suite exercise expected status observed utc appSha environment seed runId attempt testSelector artifactPath issueId blocker owner nextAction".split(
    " ",
  );
function csv(value) {
  const text = String(value ?? "");
  return '"' + (/^\s*[=+@-]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, dir] = process.argv.slice(2);
  const cases = catalogue(
    read("TESTING_STRATEGY.md"),
    mode === "catalogue" && dir ? read(dir) : null,
  );
  if (mode === "catalogue") console.log("510 IDs · 16 suites · Appendix A checksum matched");
  else {
    assert(["merge", "verify"].includes(mode));
    const load = (f) => read(dir + "/" + f);
    const manifest = JSON.parse(load("manifest.json"));
    const input = load("attempts.jsonl");
    assert(input.endsWith("\n") && digest(input) === manifest.files["attempts.jsonl"]);
    const rows = merge(
      cases,
      manifest,
      input
        .trimEnd()
        .split("\n")
        .map((x) => JSON.parse(x)),
      load,
    );
    const output =
      columns.join(",") +
      "\n" +
      rows.map((row) => columns.map((c) => csv(row[c])).join(",")).join("\n") +
      "\n";
    if (mode === "merge") writeFileSync(dir + "/catalogue.csv", output, { flag: "wx" });
    else {
      assert.equal(digest(output), digest(load("catalogue.csv")));
      const pending = rows.filter((r) => r.status !== "PASS");
      if (
        pending.length ||
        !["T1", "T2", "T5", "T6", "T7", "T8", "T9"].every((k) => manifest.gates[k] === "PASS")
      ) {
        console.error(pending.length + " cases without PASS. PHASE-15 incomplete.");
        process.exitCode = 2;
      }
    }
  }
}
