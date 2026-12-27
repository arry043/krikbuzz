import { expect, test } from "@playwright/test";

const MATCH_CORE_ROUTES = [
  "/",
  "/matches",
  "/matches/demo",
  "/matches/demo/scorecard",
  "/matches/demo/commentary",
];

const MATCH_COMMUNITY_ROUTES = [
  "/matches/demo/predictions",
  "/matches/demo/leaderboard",
  "/matches/demo/chat",
  "/matches/demo/ask",
  "/matches/demo/insights",
];

const ACCOUNT_AND_SETTINGS_ROUTES = ["/login", "/signup", "/settings", "/settings/notifications"];

const ADMIN_ROUTES_GROUP_1 = ["/admin", "/admin/matches", "/admin/simulator"];
const ADMIN_ROUTES_GROUP_2 = ["/admin/moderation", "/admin/users", "/admin/system"];

test.describe("PHASE-14 All 23 Planned Routes & Authorization Matrix", () => {
  test.describe.configure({ mode: "default" });

  test("core match & directory routes render cleanly", async ({ page }) => {
    test.setTimeout(180_000);
    for (const route of MATCH_CORE_ROUTES) {
      const res = await page.goto(route, { waitUntil: "commit" });
      expect(res?.status()).toBeLessThan(500);
      await expect(page.locator("h1, h2, main").first()).toBeVisible({ timeout: 30_000 });
    }
  });

  test("predictions, leaderboard, chat, ask, and insights routes render cleanly", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    for (const route of MATCH_COMMUNITY_ROUTES) {
      const res = await page.goto(route, { waitUntil: "commit" });
      expect(res?.status()).toBeLessThan(500);
      await expect(page.locator("h1, h2, main").first()).toBeVisible({ timeout: 30_000 });
    }
  });

  test("account, settings, and protected profile redirects work cleanly", async ({ page }) => {
    test.setTimeout(180_000);
    for (const route of ACCOUNT_AND_SETTINGS_ROUTES) {
      const res = await page.goto(route, { waitUntil: "commit" });
      expect(res?.status()).toBeLessThan(500);
      await expect(page.locator("h1, h2, main").first()).toBeVisible({ timeout: 30_000 });
    }

    await page.goto("/profile", { waitUntil: "commit" });
    await expect(page).toHaveURL(/\/login\?returnTo=/, { timeout: 30_000 });

    for (const profileSubRoute of ["/profile/predictions", "/profile/achievements"]) {
      await page.goto(profileSubRoute, { waitUntil: "commit" });
      await expect(page.getByText("Sign in required")).toBeVisible({ timeout: 30_000 });
    }
  });

  test("guest access to admin overview, matches, and simulator routes is denied", async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    for (const adminRoute of ADMIN_ROUTES_GROUP_1) {
      await page.goto(adminRoute, { waitUntil: "commit" });
      await expect(
        page.getByText(/Access Denied — Administrator Permission Required/i),
      ).toBeVisible({ timeout: 30_000 });
    }

    const adminApiRes = await request.get("/api/admin/system");
    expect(adminApiRes.status()).toBe(401);
  });

  test("guest access to admin moderation, users, and system routes is denied", async ({ page }) => {
    test.setTimeout(180_000);
    for (const adminRoute of ADMIN_ROUTES_GROUP_2) {
      await page.goto(adminRoute, { waitUntil: "commit" });
      await expect(
        page.getByText(/Access Denied — Administrator Permission Required/i),
      ).toBeVisible({ timeout: 30_000 });
    }
  });
});
