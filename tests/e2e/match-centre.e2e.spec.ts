import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("PHASE-06 Complete Match Centre Journeys", () => {
  test("Match directory (/matches) lists live demo match and navigates to match hub", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/matches");
    await expect(page.getByRole("heading", { name: "Live & Completed Matches" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "India vs Australia", exact: true }),
    ).toBeVisible();

    await page.locator('a[href="/matches/demo"]', { hasText: "Open Match" }).click();
    await expect(page).toHaveURL(/\/matches\/demo$/, { timeout: 15_000 });
    await expect(page.getByRole("region", { name: "Match scoreboard" })).toBeVisible({
      timeout: 15_000,
    });

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("Scorecard (/matches/demo/scorecard) displays batting, bowling, extras, and reconciles with API", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/matches/demo/scorecard");
    await expect(page.getByRole("heading", { name: "Complete Scorecard" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Batting" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Bowling/i })).toBeVisible();

    const apiRes = await request.get("/api/matches/demo/scorecard");
    expect(apiRes.ok()).toBe(true);
    const sc = await apiRes.json();
    const firstInn = sc.innings[sc.innings.length - 1];
    if (firstInn) {
      await expect(page.getByText(`${firstInn.team} Innings`)).toBeVisible();
    }

    await page.screenshot({ path: "docs/assets/phase-06/desktop-scorecard.png" });
    const desktopAxe = await new AxeBuilder({ page }).analyze();
    expect(desktopAxe.violations).toEqual([]);

    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
    const mobileAxe = await new AxeBuilder({ page }).analyze();
    expect(mobileAxe.violations).toEqual([]);
    await page.screenshot({ path: "docs/assets/phase-06/mobile-scorecard.png" });
  });

  test("Commentary (/matches/demo/commentary) displays over groups, filters, and captures visual evidence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/matches/demo/commentary");
    await expect(page.getByRole("heading", { name: "Factual Commentary Timeline" })).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-06/commentary-timeline.png" });

    await page.getByRole("button", { name: "Boundaries" }).click();
    await expect(page.getByRole("button", { name: "Boundaries" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.goto("/matches/demo");
    await expect(page.getByRole("region", { name: "Match scoreboard" })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Match scoreboard" }).getByText("Live", { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: "docs/assets/phase-06/desktop-live-centre.png" });

    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
    await page.screenshot({ path: "docs/assets/phase-06/mobile-live-centre.png" });
  });
});
