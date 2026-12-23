import { runCommand } from "../utilities/lib.mjs";

const STEPS = [
  {
    name: "Build @krikbuzz/contracts",
    cmd: "pnpm",
    args: ["--filter", "@krikbuzz/contracts", "build"],
  },
  {
    name: "Typecheck @krikbuzz/contracts",
    cmd: "pnpm",
    args: ["--filter", "@krikbuzz/contracts", "typecheck"],
  },
  {
    name: "Run shared runtime schema tests (test:contracts)",
    cmd: "pnpm",
    args: ["test:contracts"],
  },
  { name: "Run API endpoint contract tests (test:contract)", cmd: "pnpm", args: ["test:contract"] },
];

for (const step of STEPS) {
  console.log(`\n==> ${step.name}`);
  const res = runCommand(step.cmd, step.args, { stdio: "inherit" });
  if (res.status !== 0) {
    console.error(`\nFAILED at: ${step.name}`);
    process.exit(res.status ?? 1);
  }
}

console.log("\nverify:contracts PASSED.");
