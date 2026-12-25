import { expect, test } from "@playwright/test";

test.describe("PHASE-12 PWA Manifest, Icons, Service Worker & Offline Fallback (PWA)", () => {
  test("serves valid manifest, PNG icons, sw.js, and /offline fallback shell", async ({
    page,
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.ok()).toBe(true);
    const manifest = await manifestRes.json();
    expect(manifest.name).toBe("Krikbuzz Live");
    expect(manifest.short_name).toBe("Krikbuzz");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const iconPath of [
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-maskable-512.png",
    ]) {
      const iconRes = await request.get(iconPath);
      expect(iconRes.ok()).toBe(true);
    }

    const swRes = await request.get("/sw.js");
    expect(swRes.ok()).toBe(true);
    const swText = await swRes.text();
    expect(swText).toContain("krikbuzz-shell-");
    expect(swText).toContain("notificationclick");

    const pushKeyRes = await request.get("/api/notifications/public-key");
    expect(pushKeyRes.ok()).toBe(true);
    const pushKeyJson = await pushKeyRes.json();
    expect(typeof pushKeyJson.configured).toBe("boolean");

    await page.goto("/offline");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
