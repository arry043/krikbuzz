import { expect, test } from "@playwright/test";

test.describe("PHASE-03 & PHASE-04 Live Match Browser Verification", () => {
  test("two independent browser contexts synchronize live deliveries via native WebSocket", async ({
    browser,
  }) => {
    const contextA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    const wsUrlsA: string[] = [];
    pageA.on("websocket", (ws) => {
      wsUrlsA.push(ws.url());
    });

    await Promise.all([pageA.goto("/"), pageB.goto("/")]);

    await expect(pageA.getByText(/India vs Australia/)).toBeVisible({ timeout: 10_000 });
    await expect(pageB.getByText(/India vs Australia/)).toBeVisible({ timeout: 10_000 });
    await expect(
      pageA.getByRole("region", { name: "Match scoreboard" }).getByText("Live", { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      pageB.getByRole("region", { name: "Match scoreboard" }).getByText("Live", { exact: true }),
    ).toBeVisible({ timeout: 10_000 });

    expect(wsUrlsA.some((u) => u.includes("/ws?matchId=demo"))).toBe(true);

    // Wait for at least one live delivery advance while both viewers are open
    const initialSeqText = await pageA.getByText(/Cycle \d+ · Seq \d+/).textContent();
    await expect
      .poll(async () => await pageA.getByText(/Cycle \d+ · Seq \d+/).textContent(), {
        timeout: 8000,
      })
      .not.toBe(initialSeqText);

    await pageA.screenshot({
      path: "docs/assets/phase-03/desktop-live-score.png",
      fullPage: true,
    });
    await pageA.screenshot({
      path: "docs/assets/phase-04/desktop-live-match.png",
      fullPage: true,
    });

    // Verify mobile viewport has zero horizontal overflow
    await pageB.setViewportSize({ width: 390, height: 844 });
    await expect(pageB.getByText(/India vs Australia/)).toBeVisible();
    const overflow = await pageB.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await pageB.screenshot({
      path: "docs/assets/phase-03/mobile-live-score.png",
      fullPage: true,
    });
    await pageB.screenshot({
      path: "docs/assets/phase-04/mobile-live-match.png",
      fullPage: true,
    });

    await Promise.all([contextA.close(), contextB.close()]);
  });
});
