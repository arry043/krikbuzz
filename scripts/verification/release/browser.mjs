/* global document */
import { chromium, firefox, webkit, expect } from "@playwright/test";
import assert from "node:assert/strict";
const baseURL = process.env.CONTROL_URL;
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL));
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    const log = (data) =>
      console.log(
        JSON.stringify({
          browser: engine.name(),
          version: browser.version(),
          utc: new Date(),
          ...data,
        }),
      );
    const score = page.getByRole("region", { name: "Match scoreboard" });
    const seq = async () =>
      Number(
        (
          await page
            .getByText(/Cycle \d+ · Seq \d+/)
            .first()
            .textContent()
        ).split("Seq ")[1],
      );
    await page.goto("/");
    await expect(score).toBeVisible();
    await expect(score.getByText("Live", { exact: true })).toBeVisible();
    for (const width of [320, 375, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 760 });
      await expect(score).toBeVisible();
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
      assert(scroll <= width, "overflow at " + width);
      log({ width, scroll, scoreVisible: true });
    }
    const H = await seq();
    await context.setOffline(true);
    await page.waitForTimeout(8200);
    await context.setOffline(false);
    await expect.poll(seq, { timeout: 25000 }).toBeGreaterThan(H + 1);
    const applied = await seq();
    const range = await (await context.request.get("/api/matches/demo/balls?since=" + H)).json();
    assert(range.balls.some((b) => b.seq === applied));
    log({ H, applied, returned: range.balls.map((b) => b.seq) });
    await page.goto("/matches/demo/scorecard");
    assert.equal((await page.reload()).status(), 200);
    const manifest = await (await context.request.get("/manifest.webmanifest")).json();
    assert.equal(manifest.name, "Krikbuzz Live");
    for (const item of [...manifest.icons.map((x) => x.src), manifest.start_url]) {
      assert.equal(new URL(item, baseURL).origin, baseURL);
      assert.equal((await context.request.get(item)).status(), 200);
    }
    log({ manifest: true, reloaded: true });
  } catch (error) {
    console.error(engine.name(), error.message.slice(0, 260));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
