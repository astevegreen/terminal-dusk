// The room the zoom keeps clear at the map's foot when the lasting chips and the card in play's folded tab are both
// there (#775, #1038), on a large screen (1280x800 and 2560x1440), where the chips stand in the map's bottom left corner above
// the tab: zoomed into each region and all the way in at three places, no country's tap target has its middle under
// a chip or under the tab. On the card face test page (cards/cards.tsx): a placing, which folds the card to its tab,
// with a modifier in force, which shows as a chip.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { ActiveModifier } from "@terminal-dusk/engine";
import { wheelToDeepest } from "./deepZoom.ts";
import { longestCard, openCardsPage, show } from "./cardsPage.ts";
import { tapRegion } from "./mapTaps.ts";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";

const desertStorm: ActiveModifier = {
  source: "e1-lio-006",
  mod: { hook: "opsValue", side: "lio", add: -1 },
  expires: { kind: "turnEnd", turn: 1 },
};

/** The countries of the map's view whose tap target's middle lies inside a lasting chip or the folded tab. */
const underFoot = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const covers = [...document.querySelectorAll(".lasting-chips > li:not([data-out]) > *, .game-played-tab")].map(
      (c) => c.getBoundingClientRect(),
    );
    const view = document.querySelector(".dm-view")!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>(".dm-marker")].flatMap((marker) => {
      const r = (marker.querySelector("button") ?? marker).getBoundingClientRect();
      if (r.width === 0) return [];
      const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      if (x < view.left || x > view.right || y < view.top || y > view.bottom) return [];
      return covers.some((c) => x > c.left && x < c.right && y > c.top && y < c.bottom)
        ? [marker.dataset["country"] ?? "?"]
        : [];
    });
  });

for (const size of SWEEP_SIZES.filter((s) => s.width >= 1200)) {
  test(`with the chips and the card's folded tab together, no country's middle is under either, zoomed in, at ${size.name}`, async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const page = await sizedPage(browser, baseURL!, size);
    await openCardsPage(page);
    await show(page, { inPlay: [await longestCard(page)], ask: "place", modifiers: [desertStorm] });
    await expect(page.locator(".game-played-tab")).toBeVisible();
    await expect(page.locator(".lasting-chip").first()).toBeVisible();
    // Both stand in the map's corner: the chips above the tab, as this test is about.
    const chip = (await page.locator(".lasting-chip").first().boundingBox())!;
    const tab = (await page.locator(".game-played-tab").boundingBox())!;
    expect(chip.y + chip.height, "the chips above the tab").toBeLessThanOrEqual(tab.y + 1);
    const area = page.getByTestId("map-area");
    await expect.poll(() => underFoot(page), { message: "whole map" }).toEqual([]);
    await tapRegion(page, "Europe");
    await expect(area.getByRole("button", { name: "Next region" })).toBeVisible();
    for (let n = 0; n < 6; n++) {
      await expect
        .poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange))
        .toBe(""); // NOSONAR: one region after another
      await expect.poll(() => underFoot(page), { message: `region ${n}` }).toEqual([]); // NOSONAR
      await area.getByRole("button", { name: "Next region" }).click(); // NOSONAR
    }
    const view = (await area.locator(".dm-view").boundingBox())!;
    for (const at of [
      { x: 0.5, y: 0.5 },
      { x: 0.15, y: 0.7 },
      { x: 0.9, y: 0.1 },
    ]) {
      await area.getByRole("button", { name: "Whole map", exact: true }).click(); // NOSONAR
      await wheelToDeepest(page, area, { x: view.x + view.width * at.x, y: view.y + view.height * at.y }); // NOSONAR
      await expect.poll(() => underFoot(page), { message: `all the way in at ${at.x}, ${at.y}` }).toEqual([]); // NOSONAR
    }
    await page.context().close();
  });
}
