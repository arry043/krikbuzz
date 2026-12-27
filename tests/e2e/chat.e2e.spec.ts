import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ASSETS_DIR = path.resolve(process.cwd(), "docs/assets/phase-09");

test.describe("PHASE-09 Moderated Fan Chat Journeys", () => {
  test.beforeAll(() => {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  });

  test("Fan posts approved chat message, sees moderation block on abuse, and checks accessibility", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const email = `e2e-chat-${crypto.randomBytes(4).toString("hex")}@example.com`;
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto("/signup");
    await page.getByLabel("Display name").fill("E2E Chatter");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("textbox", { name: "Password", exact: true }).fill("Password123!");
    await page.getByRole("textbox", { name: "Confirm password" }).fill("Password123!");
    await page.getByRole("button", { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/(matches\/demo)?$/, { timeout: 15_000 });
    await expect(page.getByRole("region", { name: "Match scoreboard" })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("link", { name: "Chat", exact: true }).click();
    await expect(page).toHaveURL(/\/matches\/demo\/chat$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Live Fan Chat" }).first()).toBeVisible({
      timeout: 10_000,
    });

    const input = page.getByRole("textbox", { name: "Chat message" });
    const uniqueMsg = `What a cover drive! #${crypto.randomBytes(3).toString("hex")}`;
    await input.fill(uniqueMsg);
    await expect(input).toHaveValue(uniqueMsg);
    // Avoid low-contrast intermediate frames when the disabled palette swaps.
    await expect(page.getByRole("button", { name: "Send" })).toHaveCSS(
      "transition-property",
      "none",
    );
    await page.getByRole("button", { name: "Send" }).click({ timeout: 5_000 });
    await expect(page.getByText(uniqueMsg)).toBeVisible({ timeout: 10_000 });

    await input.fill("you are a fucking idiot");
    await expect(input).toHaveValue("you are a fucking idiot");
    await page.getByRole("button", { name: "Send" }).click({ timeout: 5_000 });
    await expect(page.getByText(/Blocked by moderation/i)).toBeVisible({
      timeout: 10_000,
    });

    await page.screenshot({
      path: path.join(ASSETS_DIR, "chat-moderation-desktop.png"),
      fullPage: false,
    });

    const axe = await new AxeBuilder({ page })
      .disableRules(["label-content-name-mismatch"])
      .analyze();
    expect(axe.violations).toEqual([]);
  });
});
