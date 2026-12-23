import { runCommand } from "../utilities/lib.mjs";

const STEPS = [
  { name: "Format check", cmd: "pnpm", args: ["format:check"] },
  { name: "Lint", cmd: "pnpm", args: ["lint"] },
  { name: "Build", cmd: "pnpm", args: ["build"] },
  { name: "Typecheck", cmd: "pnpm", args: ["typecheck"] },
  { name: "Unit tests", cmd: "pnpm", args: ["test:unit"] },
  { name: "Shared schema tests (contracts)", cmd: "pnpm", args: ["test:contracts"] },
  { name: "API endpoint contract tests (contract)", cmd: "pnpm", args: ["test:contract"] },
  { name: "API client tests", cmd: "pnpm", args: ["test:api-client"] },
  { name: "UI component tests", cmd: "pnpm", args: ["test:components"] },
  { name: "Accessibility & token tests", cmd: "pnpm", args: ["test:accessibility"] },
];

for (const step of STEPS) {
  console.log(`\n==> ${step.name}`);
  const res = runCommand(step.cmd, step.args, { stdio: "inherit" });
  if (res.status !== 0) {
    console.error(`\nFAILED at step: ${step.name}`);
    process.exit(res.status ?? 1);
  }
}

console.log("\nAll npm run check steps PASSED.");
