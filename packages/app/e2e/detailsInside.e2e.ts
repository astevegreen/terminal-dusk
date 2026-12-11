// The Details panel stays inside the window the whole time it opens, not only once it has settled (#1082): its box was
// measured past the right edge while it slid in. Checked at 844x390 (screen density 2 and 3), 1280x800 and 2560x1440.
import { expect, test } from "@playwright/test";
import { openMenu, detailsItem } from "./menu.ts";
import { playOpening } from "./start.ts";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";

for (const size of SWEEP_SIZES) {
  test(`the Details panel is inside the window as it opens and when open, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await sizedPage(browser, baseURL!, size);
    await page.goto("/");
    await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)", exact: true }).click();
    await page.getByRole("button", { name: "Play as LIO" }).click();
    await playOpening(page);
    await openMenu(page);
    // Every frame from the tap until well after the slide, the panel's and its body's right edge against the window.
    await page.evaluate(() => {
      const seen: number[] = [];
      const w = window as unknown as { __rights: number[]; __done: boolean };
      w.__rights = seen;
      w.__done = false;
      const until = performance.now() + 700;
      const tick = (): void => {
        for (const el of document.querySelectorAll(".game-details, .game-details-body")) {
          seen.push(el.getBoundingClientRect().right - innerWidth);
        }
        if (performance.now() < until) requestAnimationFrame(tick);
        else w.__done = true;
      };
      requestAnimationFrame(tick);
    });
    await detailsItem(page).click();
    await expect(page.locator(".game-details-body")).toBeVisible();
    await page.waitForFunction(() => (window as unknown as { __done: boolean }).__done);
    const rights = await page.evaluate(() => (window as unknown as { __rights: number[] }).__rights);
    expect(rights.length).toBeGreaterThan(0);
    expect(Math.max(...rights)).toBeLessThanOrEqual(0.5);
    const body = (await page.locator(".game-details-body").boundingBox())!;
    expect(body.x + body.width).toBeLessThanOrEqual(size.width + 0.5);
    await page.context().close();
  });
}
