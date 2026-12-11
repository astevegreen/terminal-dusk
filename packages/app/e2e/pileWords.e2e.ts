// The words under the hand strip's Discard and Removed buttons stand clear of their buttons' edges on a large screen
// (#1034): at no padding "Discard" ran into "Removed" and the rival's counts. Checked at 1280x800, 1920x1080 and
// 2560x1440 (the sizes that show the words; a phone shows the icons only).
import { expect, test } from "@playwright/test";
import { startSixRegionGame } from "./start.ts";
import { uiScale } from "./sizes.ts";
import { sizedPage } from "./sweepSizes.ts";

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
  [2560, 1440],
] as const) {
  test(`the pile buttons' words stand clear of the buttons' edges at ${width}x${height}`, async ({
    browser,
    baseURL,
  }) => {
    const page = await sizedPage(browser, baseURL!, { name: `${width}x${height}`, width, height, scale: 1 });
    await startSixRegionGame(page, 3);
    const gaps = await page.evaluate(() =>
      [...document.querySelectorAll(".strip-pile")].map((button) => {
        const word = document.createRange();
        word.selectNodeContents(button.querySelector(".strip-pile-word")!);
        const b = button.getBoundingClientRect();
        const w = word.getBoundingClientRect();
        return { name: button.getAttribute("aria-label") ?? "", left: w.left - b.left, right: b.right - w.right };
      }),
    );
    expect(gaps).toHaveLength(2);
    // A few pixels at 1280x800, growing with the screen's scale.
    const wanted = 3 * uiScale({ width, height });
    for (const gap of gaps) {
      expect(gap.left, `${gap.name}, left`).toBeGreaterThanOrEqual(wanted);
      expect(gap.right, `${gap.name}, right`).toBeGreaterThanOrEqual(wanted);
    }
    await page.context().close();
  });
}
