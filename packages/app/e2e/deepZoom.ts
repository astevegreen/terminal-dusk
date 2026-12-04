// Zooming the drawn map to its deepest and reading how sharp the picture is there (#878; not a test file). A wheel is
// how a mouse zooms (a click never does, #877); once the view settles the sharper picture's tiles load for what is on
// the screen (SharpTiles.tsx), and `sharpness` reads how many screen pixels each picture pixel covers. Also shared by
// the map's tests that zoom with the wheel from the whole map (mouseZoom.e2e.ts, quieterMap.e2e.ts).
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { mapForm } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

/**
 * The most screen pixels a tile's pixel may cover at the deepest zoom. The goal is 1.5 (#878), which the tiles reach
 * built from NASA's 21600 pixel picture; built from the 5400 pixel one on disk (2.1 pixels to a map unit) the deepest
 * zoom on a phone with 3 pixels to the CSS pixel shows each pixel about 2.1 times larger, against about 1.5 times
 * that for the first picture. Tighten this to 1.6 when the tiles are rebuilt from the larger source. It holds at the
 * phone and 1280x800 sizes (sharpZoom.e2e.ts); a large screen zooms deeper (the deepest zoom is MAX_ZOOM times the
 * whole map, which is drawn larger there), so there the check is MIN_GAIN.
 */
export const MAX_MAGNIFICATION = 2.3;

/**
 * How many times sharper than the first picture the tiles must show the world at the deepest zoom, on any screen: the
 * two pictures are drawn at the same zoom, so this is the tiles' pixels to a map unit over the first picture's. Built
 * from the 5400 pixel source the tiles keep its 2.1 pixels to the unit, while the first picture shrinks the crop's 4200
 * source pixels across to 2800 (1.4 to the unit): 1.5, less a little for rounding. Raise it to 2.1 with the 21600
 * pixel source (3 pixels to the unit, sharpTiles.mjs).
 */
export const MIN_GAIN = 1.45;

const world = (area: Locator): Locator => area.locator(".dm-world");

/** Wheels in at the screen point (x, y), then waits for the view to settle (no will-change on the wrapper). */
export async function wheelToDeepest(page: Page, area: Locator, at: { x: number; y: number }): Promise<void> {
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -400); // NOSONAR: await in a loop, one wheel step after another
  await expect.poll(() => world(area).evaluate((el) => (el as HTMLElement).dataset["whole"])).not.toBe("true");
  await expect.poll(() => world(area).evaluate((el) => (el as HTMLElement).style.willChange)).toBe("");
}

/** The middle of an element on screen. */
export const centre = async (locator: Locator): Promise<{ x: number; y: number }> => {
  const b = (await locator.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Wheels in over the middle of the map until it is as close as it goes, and waits for the view to settle. */
export async function zoomDeep(page: Page, area: Locator): Promise<void> {
  await wheelToDeepest(page, area, await centre(area.locator(".dm-view")));
}

/** The six-region game on its whole map, once the view has settled there. */
export async function startOnWholeMap(page: Page): Promise<Locator> {
  const area = await startSixRegionGame(page, 1);
  await area.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  return area;
}

export type Sharpness = {
  /** Tiles whose cell is on the screen, and how many of them have loaded. */
  onScreen: number;
  loaded: number;
  /** Screen pixels to one pixel of the first picture and of the least sharp loaded tile on the screen. */
  first: number;
  worst: number;
};

/** What the picture shows on the screen now: the tiles on it and the most its pixels are magnified. */
export const sharpness = (area: Locator): Promise<Sharpness> =>
  area.evaluate((el) => {
    const view = el.querySelector(".dm-view")!.getBoundingClientRect();
    const wrapper = el.querySelector<HTMLElement>(".dm-world")!;
    const scale = (wrapper.getBoundingClientRect().width / wrapper.offsetWidth) * window.devicePixelRatio;
    const first = el.querySelector<HTMLImageElement>("img.dm-picture:not(.dm-sharp)")!;
    const on = [...el.querySelectorAll<HTMLImageElement>("img.dm-sharp")].filter((t) => {
      const r = t.getBoundingClientRect();
      return r.right > view.left && r.left < view.right && r.bottom > view.top && r.top < view.bottom;
    });
    const loaded = on.filter((t) => t.complete && t.naturalWidth > 0);
    // Layout units to picture pixels: a tile's own pixels over its width in units.
    const magnified = (t: HTMLImageElement): number => scale / (t.naturalWidth / t.offsetWidth);
    return {
      onScreen: on.length,
      loaded: loaded.length,
      first: scale / (first.naturalWidth / first.offsetWidth),
      worst: Math.max(0, ...loaded.map(magnified)),
    };
  });

/** Waits for every tile on the screen to load, then returns how sharp the picture is. */
export async function loadedSharpness(area: Locator): Promise<Sharpness> {
  await expect.poll(async () => (await sharpness(area)).onScreen).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const s = await sharpness(area);
      return s.loaded === s.onScreen;
    })
    .toBe(true);
  return sharpness(area);
}
