// Shared reading and tapping of the drawn map for the Playwright tests (not a test file). Since #772 each country is
// drawn as a plaque or a badge at the same size on screen at every zoom, and its marker is its tap target (at least
// 44 px each way), so on a zoomed-out map the countries cover much of each region. The wrapper says which form shows
// and whether the view is the whole map, once the view settles (mapControl.ts).
import type { Locator, Page } from "@playwright/test";

export type MapForm = { form: "plaque" | "badge"; whole: boolean };

/** The form the countries show, and whether the view is the whole map, as the wrapper says once the view settles. */
export const mapForm = (page: Page): Promise<MapForm> =>
  page
    .getByTestId("map-area")
    .locator(".dm-world")
    .evaluate((el) => ({
      form: (el as HTMLElement).dataset["form"] === "badge" ? "badge" : "plaque",
      whole: (el as HTMLElement).dataset["whole"] === "true",
    }));

/** The drawn form of each country (its plaque or its badge, whichever shows), not its larger tap target. */
export const drawnForms = (area: Locator): Locator =>
  area.locator(".dm-marker .dm-plaque:visible, .dm-marker .dm-badge:visible");

/**
 * Taps the page at (x, y) with a finger: a touch pointer, which the map still zooms on, where a mouse click never does
 * (#877). Playwright's own tap needs a touch browser context, so the touch goes through the browser's input
 * protocol, which any context takes.
 */
export async function fingerTap(page: Page, x: number, y: number): Promise<void> {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
}

/** Taps the middle of `target` with a finger: where two countries' targets overlap there, the app sends the tap to the
 *  nearer centre, which is this one. */
export async function tapMiddle(page: Page, target: Locator): Promise<void> {
  const box = await target.boundingBox();
  if (box === null) throw new Error("nothing to tap");
  await fingerTap(page, box.x + box.width / 2, box.y + box.height / 2);
}

/**
 * Taps the region named `name` where no country covers it, as a player taps a region's open ground (a tap on a
 * country there does the country's own thing). Throws when every spot of it in view is covered.
 */
export async function tapRegion(page: Page, name: string): Promise<void> {
  const region = page.getByTestId("map-area").getByRole("button", { name, exact: true });
  const spot = await region.evaluate((el) => {
    const view = el.closest(".dm-view")!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const [left, right] = [Math.max(r.left, view.left) + 2, Math.min(r.right, view.right) - 2];
    const [top, bottom] = [Math.max(r.top, view.top) + 2, Math.min(r.bottom, view.bottom) - 2];
    // The spot nearest the middle of what shows of it: a finger lands with some slack, and near an edge the browser
    // takes it for the thin banner or the hand strip beside it.
    const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const away = (p: { x: number; y: number }): number => Math.hypot(p.x - middle.x, p.y - middle.y);
    let best: { x: number; y: number } | null = null;
    for (let y = top; y <= bottom; y += 6)
      for (let x = left; x <= right; x += 6)
        if (document.elementFromPoint(x, y) === el && (best === null || away({ x, y }) < away(best))) best = { x, y };
    return best;
  });
  if (spot === null) throw new Error(`every spot of ${name} in view is covered`);
  await fingerTap(page, spot.x, spot.y);
}

/** Waits until the page has drawn two more frames: anything a tap, a click or a drag's end set off has run by then. */
export const nextFrames = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
