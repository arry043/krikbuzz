import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-320", width: 320, height: 568 },
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
];

test.describe("Krikbuzz Live PHASE-01 E2E & Responsive Foundations", () => {
  test("home page displays live match scoreboard and zero console/hydration errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      consoleErrors.push(err.message);
    });

    await page.goto("/");
    await expect(page.getByText(/India vs Australia/)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("At the Crease")).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByRole("region", { name: "Match scoreboard" }).getByText("Live", { exact: true }),
    ).toBeVisible({ timeout: 10_000 });

    expect(consoleErrors).toEqual([]);
  });

  test("home page represents API failure honestly when /api/matches/demo fails", async ({
    page,
  }) => {
    await page.route("**/api/matches/demo", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: '{"statusCode":503,"code":"SERVICE_UNAVAILABLE","message":"Match feed down","requestId":"req-test"}',
      }),
    );

    await page.goto("/");
    await expect(page.getByText("Match feed temporarily unavailable")).toBeVisible({
      timeout: 10_000,
    });
  });

  test("development design-system and match-preview routes render cleanly and pass axe checks", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/dev/design-system");
    await expect(page.getByText("Development-Only Design System Preview")).toBeVisible();
    const designAxe = await new AxeBuilder({ page }).analyze();
    expect(designAxe.violations).toEqual([]);

    await page.goto("/dev/match-preview");
    await expect(page.getByText("142/3", { exact: true })).toBeVisible();
    await expect(page.getByText("Virat Kohli")).toBeVisible();

    // Interactive preview transitions: Four + Prediction + Long names + Hindi
    await page.getByRole("button", { name: "+ Four" }).click();
    await expect(page.getByText("146/3", { exact: true })).toBeVisible();

    const rightRail = page.getByRole("complementary", { name: "Predictions and fan rail" });
    await rightRail.getByRole("radio", { name: /6–10 runs/ }).click();
    await rightRail.getByRole("button", { name: "Confirm 6–10 runs" }).click();
    await expect(rightRail.getByText(/Innings 1 · Over 16 · Pick 6–10/)).toBeVisible();

    await page.getByRole("switch", { name: "Long player names" }).click();
    await expect(
      page.getByText("ThiruvananthapuramVenkatasubramanian SuryakumarYadav"),
    ).toBeVisible();

    await page.getByRole("switch", { name: "Hindi commentary" }).click();
    await expect(page.getByText(/कोहली ने स्टार्क की गेंद/)).toBeVisible();

    const matchAxe = await new AxeBuilder({ page }).analyze();
    expect(matchAxe.violations).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  for (const vp of VIEWPORTS) {
    test(`zero page-level horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/dev/match-preview");
      await expect(page.getByText("142/3", { exact: true })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    });
  }

  test("keyboard navigation reaches skip link and interactive buttons", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
  });

  test("supports reduced motion preference cleanly", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dev/match-preview");
    await expect(page.getByText("142/3", { exact: true })).toBeVisible();
  });
});
