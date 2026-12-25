import { expect, test } from "@playwright/test";

test.describe("PHASE-02 Authentication Browser Journeys", () => {
  test("full signup -> profile edit -> reload persistence -> logout -> protected redirect -> login -> error handling", async ({
    page,
  }) => {
    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const email = `e2e-${unique}@krikbuzz.test`;
    const password = "E2ePassword!2026";
    const initialName = "E2E Cricket Fan";
    const updatedName = "E2E Updated Fan";

    // 1. Open home as guest
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

    // 2. Navigate to signup
    await page.getByRole("link", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/signup/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Join Krikbuzz Live" })).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-02/signup-desktop.png", fullPage: true });

    // 3. Register unique user
    await page.getByLabel("Display name").fill(initialName);
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    // 4. Verify authenticated header & zero tokens in browser storage
    await expect(page).toHaveURL(/\/$/);
    const accountBtn = page.getByRole("button", {
      name: new RegExp(`Account menu for ${initialName}`),
    });
    await expect(accountBtn).toBeVisible();
    await accountBtn.click();
    await page.screenshot({ path: "docs/assets/phase-02/account-menu-desktop.png" });

    const storageDump = await page.evaluate(() => ({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }));
    expect(JSON.stringify(storageDump)).not.toContain("eyJ");

    // 5. Navigate to profile, edit display name, save
    await page.getByRole("menuitem", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText(email).first()).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-02/profile-desktop.png", fullPage: true });

    await page.getByRole("button", { name: "Edit profile" }).click();
    await page.screenshot({
      path: "docs/assets/phase-02/profile-editing-desktop.png",
      fullPage: true,
    });
    await page.getByLabel("Display name").fill(updatedName);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Profile changes saved.")).toBeVisible();
    await expect(page.getByRole("heading", { name: updatedName })).toBeVisible();
    await page.screenshot({
      path: "docs/assets/phase-02/profile-saved-desktop.png",
      fullPage: true,
    });

    // 6. Refresh browser & verify persisted session + updated name
    await page.reload();
    await expect(page.getByRole("heading", { name: updatedName })).toBeVisible();

    // 7. Logout & verify protected /profile redirects guest to /login?returnTo=/profile
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();

    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?returnTo=(%2F|\/)profile/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-02/login-desktop.png", fullPage: true });

    // 8. Invalid credentials error
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("WrongPassword!123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Invalid email or password.")).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-02/login-error-desktop.png", fullPage: true });

    // 9. Valid login returns to /profile (safe return navigation)
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/profile/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: updatedName })).toBeVisible({
      timeout: 15_000,
    });

    // Mobile profile screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "docs/assets/phase-02/profile-mobile.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });

    // 10. Duplicate signup handling
    await page.getByRole("button", { name: "Log out" }).click();
    await page.goto("/signup");
    await page.getByLabel("Display name").fill("Dup");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/already exists/i)).toBeVisible();
  });

  test("mobile viewport authentication flow has no horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-02/login-mobile.png", fullPage: true });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Join Krikbuzz Live" })).toBeVisible();
    await page.screenshot({ path: "docs/assets/phase-02/signup-mobile.png", fullPage: true });
  });
});
