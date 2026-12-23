import fs from "node:fs";
import path from "node:path";

import { ROOT_DIR } from "../utilities/lib.mjs";

const TARGETS = [".turbo", "coverage", "playwright-report", "test-results"];

const WORKSPACE_ROOTS = ["apps", "packages"];
const PACKAGE_TARGETS = ["dist", ".next", "out", ".turbo", "coverage"];

let removed = 0;

for (const rel of TARGETS) {
  const full = path.join(ROOT_DIR, rel);
  if (fs.existsSync(full)) {
    fs.rmSync(full, { recursive: true, force: true });
    console.log(`Removed ${rel}`);
    removed += 1;
  }
}

for (const root of WORKSPACE_ROOTS) {
  const rootPath = path.join(ROOT_DIR, root);
  if (!fs.existsSync(rootPath)) continue;
  for (const entry of fs.readdirSync(rootPath)) {
    for (const target of PACKAGE_TARGETS) {
      const full = path.join(rootPath, entry, target);
      if (fs.existsSync(full)) {
        fs.rmSync(full, { recursive: true, force: true });
        console.log(`Removed ${path.join(root, entry, target)}`);
        removed += 1;
      }
    }
  }
}

console.log(`Clean finished (${removed} directories removed).`);
