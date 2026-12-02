// A country's details box stays inside the visible map (#839), zoomed into Europe at 844x390 and 1280x800: Belarus
// and Ukraine, the countries whose boxes ran under the hand strip and the thin banner. The box lies inside the map
// area, below the region header and above the card in play's tab, its Close button is a 44 px target with nothing
// over it, and the country's own name is not covered by it.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { box } from "./measure.ts";
import { mapForm, tapMiddle, tapRegion } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

const marker = (page: Page, country: string): Locator =>
  page.getByTestId("map-area").locator(`.dm-marker[data-country="${country}"]`);

/** What `locator` shows at its middle: the thing itself (or a part of it), not something laid over it. */
const onTop = (locator: Locator): Promise<boolean> =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && el.contains(hit);
  });

async function zoomIntoEurope(page: Page): Promise<void> {
  await startSixRegionGame(page);
  await tapRegion(page, "Europe");
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
}

for (const country of ["belarus", "ukraine"]) {
  test(`${country}'s details box lies inside the visible map, its Close button can be tapped and its name shows`, async ({
    page,
  }) => {
    await zoomIntoEurope(page);
    const flag = marker(page, country);
    const name = (await flag.getAttribute("title"))!;
    await tapMiddle(page, flag);
    const details = page.getByTestId("map-area").getByRole("dialog", { name });
    await expect(details).toBeVisible();

    const b = await box(details);
    const area = await box(page.getByTestId("map-area").locator(".dm-view"));
    const header = await page.locator(".dm-header").evaluate((el) => el.getBoundingClientRect().bottom);
    const tab = page.getByTestId("played-tab");
    const floor = (await tab.count()) > 0 ? (await box(tab)).top : area.bottom;
    expect(b.left, "left edge").toBeGreaterThanOrEqual(area.left - 1);
    expect(b.right, "right edge").toBeLessThanOrEqual(area.right + 1);
    expect(b.top, "below the header").toBeGreaterThanOrEqual(Math.max(area.top, header) - 1);
    expect(b.bottom, "above the hand strip and the tab").toBeLessThanOrEqual(Math.min(area.bottom, floor) + 1);
    expect((await box(page.getByTestId("hand"))).top).toBeGreaterThanOrEqual(b.bottom - 1);

    const close = details.getByRole("button", { name: "Close" });
    const c = await box(close);
    expect(c.width).toBeGreaterThanOrEqual(43.99);
    expect(c.height).toBeGreaterThanOrEqual(43.99);
    expect(await onTop(close), "nothing over Close").toBe(true);
    expect(await onTop(details.getByRole("heading", { name })), "the name is not covered").toBe(true);
    // The country itself is still in view, beside the box and not under it.
    expect(await onTop(flag.getByRole("button")), "the country is not covered").toBe(true);

    await close.click();
    await expect(details).toBeHidden();
  });
}
