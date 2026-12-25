// The room the zoom keeps clear at the map's foot when the lasting chips and the card in play's folded tab are both
// there (#775, #1038, #1106): zoomed into each region (by a tap on it, then by the arrows) and all the way in at three
// places, no country's tap target has its middle under a chip or under the tab, and in a region none of its own drawn
// countries is under its header. On a large screen (1280x800 and
// 2560x1440) the chips stand in the map's bottom left corner above the tab; on a phone they are in a row above the map.
// On the card face test page (cards/cards.tsx): a placing, which folds the card to its tab, with a modifier in force,
// which shows as a chip. Played with the card whose text is longest, on the large screens, and on every screen with the
// card whose folded tab is widest: its name reaches furthest over the map, so it can lie over a neighbouring region's
// country where a shorter one does not.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { ActiveModifier } from "@terminal-dusk/engine";
import type { CardsPage } from "./cards/cards.tsx";
import { wheelToDeepest } from "./deepZoom.ts";
import { longestCard, openCardsPage, show } from "./cardsPage.ts";
import { tapRegion } from "./mapTaps.ts";
import { shownCountries } from "./shownCountries.ts";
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

/**
 * The first deck's card whose folded tab is widest on this screen: each is put in play in one go on the page (the page
 * draws each at once), and its tab measured.
 */
const widestTabCard = async (page: Page): Promise<string> => {
  await show(page, { ask: "place" });
  return page.evaluate(() => {
    const { cards, show: put } = (window as unknown as { cardsPage: CardsPage }).cardsPage;
    let widest = { id: "", width: 0 };
    for (const { id } of cards) {
      put({ inPlay: [id] });
      const width = document.querySelector(".game-played-tab")?.getBoundingClientRect().width ?? 0;
      if (width > widest.width) widest = { id, width };
    }
    return widest.id;
  });
};

const large = (size: { width: number }): boolean => size.width >= 1200;

const RUNS = [
  ...SWEEP_SIZES.filter(large).map((size) => ({ size, which: "the longest text", pick: longestCard })),
  ...SWEEP_SIZES.map((size) => ({ size, which: "the widest folded tab", pick: widestTabCard })),
];

for (const { size, which, pick } of RUNS) {
  test(`with the chips and the card's folded tab together, no country's middle is under either, zoomed in, at ${size.name}, for the card with ${which}`, async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const page = await sizedPage(browser, baseURL!, size);
    await openCardsPage(page);
    await show(page, { inPlay: [await pick(page)], ask: "place", modifiers: [desertStorm] });
    await expect(page.locator(".game-played-tab")).toBeVisible();
    await expect(page.locator(".lasting-chip").first()).toBeVisible();
    const area = page.getByTestId("map-area");
    // The chips where this test is about: on a large screen in the map's corner above the tab, on a phone above the map.
    const chip = (await page.locator(".lasting-chip").first().boundingBox())!;
    const next = large(size) ? page.locator(".game-played-tab") : area.locator(".dm-view");
    expect(chip.y + chip.height, "the chips' place").toBeLessThanOrEqual((await next.boundingBox())!.y + 1);
    await expect.poll(() => underFoot(page), { message: "whole map" }).toEqual([]);
    await tapRegion(page, "Europe");
    await expect(area.getByRole("button", { name: "Next region" })).toBeVisible();
    for (let n = 0; n < 6; n++) {
      await expect
        .poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange))
        .toBe(""); // NOSONAR: one region after another
      await expect.poll(() => underFoot(page), { message: `region ${n}` }).toEqual([]); // NOSONAR
      // Panning clear of the tab never puts what is drawn of the region's own countries under its header.
      const shown = await shownCountries(page); // NOSONAR
      expect(shown.drawn, `region ${n}`).toBeGreaterThan(0);
      expect(shown.under, `region ${n}: under the header`).toEqual([]);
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
