import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ASSETS_DIR = path.resolve(process.cwd(), "docs/assets/phase-07");

test.describe("PHASE-07 Predictions, Leaderboard & Personal Analytics Journeys", () => {
  test.beforeAll(() => {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  });

  test("Fan signs up, submits over prediction, checks receipt, leaderboard, and personal analytics", async ({
    page,
  }) => {
    const email = `e2e-pred-${crypto.randomBytes(4).toString("hex")}@example.com`;
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Sign up as a fresh fan
    await page.goto("/signup");
    await page.getByLabel("Display name").fill("E2E Predictor");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("textbox", { name: "Password", exact: true }).fill("Password123!");
    await page.getByRole("textbox", { name: "Confirm password" }).fill("Password123!");
    await page.getByRole("button", { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/(matches\/demo)?$/, { timeout: 15_000 });

    // 2. Navigate to /matches/demo/predictions via SPA nav link and submit a pick
    await page.getByRole("link", { name: "Predict" }).click();
    await expect(page).toHaveURL(/\/matches\/demo\/predictions$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "Predict the Next Over" })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("radio", { name: "6–10" }).click();
    await page.getByRole("button", { name: /Confirm pick: 6-10/i }).click();

    await expect(page.getByText(/Pending/i).first()).toBeVisible({ timeout: 10_000 });
    await page.screenshot({
      path: path.join(ASSETS_DIR, "prediction-receipt-desktop.png"),
      fullPage: false,
    });

    // 3. Visit Leaderboard (/matches/demo/leaderboard) via SPA nav link
    await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
    await expect(page).toHaveURL(/\/matches\/demo\/leaderboard$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "Prediction Leaderboard" }).first()).toBeVisible(
      {
        timeout: 10_000,
      },
    );
    await page.screenshot({
      path: path.join(ASSETS_DIR, "leaderboard-desktop.png"),
      fullPage: false,
    });

    const axeLb = await new AxeBuilder({ page })
      .disableRules(["label-content-name-mismatch"])
      .analyze();
    expect(axeLb.violations).toEqual([]);

    // 4. Visit Profile Predictions & Achievements
    await page.goto("/profile/predictions");
    await expect(page.getByRole("heading", { name: "My Predictions & Analytics" })).toBeVisible({
      timeout: 10_000,
    });
    await page.screenshot({
      path: path.join(ASSETS_DIR, "profile-predictions-desktop.png"),
      fullPage: false,
    });

    await page.getByRole("link", { name: "Achievements" }).click();
    await expect(page).toHaveURL(/\/profile\/achievements$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "Achievements" })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("First Pick")).toBeVisible({ timeout: 10_000 });
  });
});
