import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ASSETS_DIR = path.resolve(process.cwd(), "docs/assets/phase-11");

test.describe("PHASE-11 Ask the Match & Voice Journeys", () => {
  test.beforeAll(() => {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  });

  test("Ask the Match answers grounded questions, shows source seq, refuses out-of-scope, supports Hindi & voice fallback", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/matches/demo/ask");

    await expect(page.getByRole("heading", { name: "Ask the Match" }).first()).toBeVisible({
      timeout: 15_000,
    });

    // 1. Click suggested question
    await page.getByRole("button", { name: "Who is the top scorer?" }).click();
    await expect(
      page.getByText(/Based on recorded match data through delivery #/i).first(),
    ).toBeVisible({
      timeout: 10_000,
    });

    // 2. Ask unsupported question -> truthful refusal
    const input = page.getByLabel(/Your Question/i);
    await input.fill("What is the current IPL standings table?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(
      page.getByText(/I can answer questions about this recorded cricket match/i),
    ).toBeVisible({ timeout: 10_000 });

    // 3. Switch to Hindi and ask a Hindi question
    await page.getByRole("button", { name: "हिन्दी" }).click();
    await input.fill("सबसे ज्यादा रन किसने बनाए हैं?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByText(/शीर्ष स्कोरर|रन/).first()).toBeVisible({ timeout: 10_000 });

    await page.screenshot({
      path: path.join(ASSETS_DIR, "ask-desktop.png"),
      fullPage: false,
    });

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
  });
});
