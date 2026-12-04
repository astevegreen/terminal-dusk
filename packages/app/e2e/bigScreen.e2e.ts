// Big screens (#879; docs/design/screen-layout.md, principle 6): from 1280x800 up to 3840x2160 the furniture (the
// status strip, the hand strip and its chips, the map's plaques) grows in step with the screen, so a big screen looks
// like the 1280x800 one, only larger. One scale drives them all (typeScale.css, --ui-px). At each size the pieces' sizes
// are the 1280x800 sizes times the scale, nothing overlaps or scrolls, every tap target is at least 44 px, and "Whole
// map" still keeps every country clear of the furniture. A screenshot at each size is saved in the test's output
// folder and attached. The phone (844x390) is the other project and has no scale.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { stripChips } from "./answer.ts";
import { box, coveredOnMap, expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { BIG_SIZES, uiScale } from "./sizes.ts";
import { startSixRegionGame } from "./start.ts";

/** The sizes of the pieces, in px, as they are on this page now. */
async function pieces(page: Page): Promise<Record<string, number>> {
  const strip = await box(page.getByTestId("hand"));
  const status = await box(page.getByTestId("status-bar"));
  const chip = await box(stripChips(page).first());
  // The plaque's size is a setting of the map's lettering; which form a country shows (plaque or badge) is the fit rule's.
  const plaque = await page
    .locator(".game")
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).getPropertyValue("--map-plaque-h")));
  const tool = await box(page.locator(".dm-tools button").first());
  const font = await page.locator(".game").evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  return {
    font,
    "hand strip height": strip.height,
    "status strip height": status.height,
    "first chip height": chip.height,
    "plaque height": plaque,
    "map tool height": tool.height,
  };
}

test("from 1280x800 to 3840x2160 the furniture grows with one scale, and the map stays the board", async ({
  page,
}, testInfo) => {
  // The test sets every size itself, so either project runs the same four sizes.
  test.setTimeout(120_000);
  let baseline: Record<string, number> | undefined;
  for (const size of BIG_SIZES) {
    await page.setViewportSize(size);
    const map = await startSixRegionGame(page);
    await map.getByRole("button", { name: "Whole map" }).click();
    const scale = uiScale(size);
    const now = await pieces(page);
    baseline ??= now;
    for (const [name, value] of Object.entries(now)) {
      const expected = baseline[name]! * scale;
      expect(
        Math.abs(value - expected),
        `${name} at ${size.width}x${size.height}: ${value}, wanted ${expected}`,
      ).toBeLessThanOrEqual(Math.max(1.5, expected * 0.02));
    }
    await expectNoPageScroll(page);
    await expectTapTargets(page);
    expect(await coveredOnMap(page), `${size.width}x${size.height}`).toEqual([]);
    await shoot(page, testInfo, "big", `screen-${size.height}`);
  }
});
