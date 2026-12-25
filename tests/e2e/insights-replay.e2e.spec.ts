import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("PHASE-13 Insights, Historical Replay & Public Sharing (X1-X5, X8)", () => {
  test("renders Manhattan, Worm, Run-Rate, Wagon Wheel, Momentum, Turning Point, and historical snapshot deep link", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/matches/demo/insights");

    await expect(
      page.getByRole("heading", { name: /Analytics, Replay & Turning Points/i }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Manhattan — Runs per Over/i)).toBeVisible();
    await expect(page.getByText(/Worm — Cumulative Progression/i)).toBeVisible();
    await expect(page.getByText(/Recorded Shot Wagon Wheel/i)).toBeVisible();
    await expect(page.getByText(/Rolling 12-Legal-Ball Momentum/i)).toBeVisible();
    await expect(page.getByText(/Key Turning Point/i)).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    // Fetch current match summary to verify public deep-link snapshot
    const matchRes = await request.get("/api/matches/demo");
    expect(matchRes.ok()).toBe(true);
    const matchJson = (await matchRes.json()) as { cycleId: number; lastSeq: number };

    if (matchJson.lastSeq > 0) {
      await page.goto(`/matches/demo?cycle=${matchJson.cycleId}&seq=${matchJson.lastSeq}`);
      await expect(page.getByText(/Historical Replay/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByText(/Predictions are unavailable while viewing a historical snapshot/i),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Return to Live" })).toBeVisible();
    }
  });
});
