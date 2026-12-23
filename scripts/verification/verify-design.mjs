import fs from "node:fs";
import path from "node:path";

import { ROOT_DIR, runCommand } from "../utilities/lib.mjs";

console.log("KRIKBUZZ LIVE — Design System Verification\n");

// 1. Check DESIGN.md required hex tokens appear in colors.css
const colorsCssPath = path.join(ROOT_DIR, "packages/ui/src/tokens/colors.css");
const colorsCss = fs.readFileSync(colorsCssPath, "utf8").toLowerCase();

const REQUIRED_TOKENS = [
  ["--kb-paper", "#faf9f5"],
  ["--kb-sheet", "#ffffff"],
  ["--kb-ink", "#15231f"],
  ["--kb-secondary", "#51605a"],
  ["--kb-pitch", "#073c32"],
  ["--kb-pitch-hover", "#105344"],
  ["--kb-on-pitch", "#ffffff"],
  ["--kb-on-pitch-muted", "#cde5d9"],
  ["--kb-rule", "#d6ddd6"],
  ["--kb-control", "#697b72"],
  ["--kb-marker", "#ff9e42"],
  ["--kb-amber-ink", "#884100"],
  ["--kb-live", "#b31e33"],
  ["--kb-lamp", "#ff7882"],
  ["--kb-link", "#14569c"],
  ["--kb-wash", "#e4f1e9"],
  ["--kb-alert-wash", "#fce9e9"],
];

let failed = false;
for (const [cssVar, hex] of REQUIRED_TOKENS) {
  if (!colorsCss.includes(`${cssVar}: ${hex}`)) {
    console.error(`MISSING or MISMATCHED CSS token: ${cssVar}: ${hex}`);
    failed = true;
  }
}

// 2. Ensure legacy navy/lime theme tokens are absent from active UI sources
const scanDirs = [path.join(ROOT_DIR, "packages/ui/src"), path.join(ROOT_DIR, "apps/web/src")];
const LEGACY_HEXES = ["#08111f", "#101d30", "#b7f34a"];

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx|css|svg)$/.test(entry.name)) out.push(full);
  }
  return out;
}

for (const dir of scanDirs) {
  for (const file of walkFiles(dir)) {
    const content = fs.readFileSync(file, "utf8").toLowerCase();
    for (const legacy of LEGACY_HEXES) {
      if (content.includes(legacy)) {
        console.error(
          `LEGACY THEME TOKEN (${legacy}) found in active file: ${path.relative(ROOT_DIR, file)}`,
        );
        failed = true;
      }
    }
  }
}

// 3. Check self-hosted font packages exist in apps/web node_modules
for (const fontPkg of [
  "@fontsource/barlow-condensed",
  "@fontsource/source-sans-3",
  "@fontsource/noto-sans-devanagari",
]) {
  const pkgPath = path.join(ROOT_DIR, "apps/web/node_modules", fontPkg, "package.json");
  if (!fs.existsSync(pkgPath)) {
    console.error(`MISSING self-hosted font package in apps/web: ${fontPkg}`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log("Design token & legacy-theme checks PASSED.");
const a11yRes = runCommand("pnpm", ["test:accessibility"], { stdio: "inherit" });
process.exit(a11yRes.status ?? 1);
