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
 * built from NASA's 21600 pixel picture (3 pixels to a map unit, sharpTiles.mjs); 1.6 leaves a little for rounding.
 * Built from the 5400 pixel picture instead, a phone with 3 pixels to the CSS pixel showed each pixel about 2.1 times
 * larger, which fails this. It holds at the phone and 1280x800 sizes (sharpZoom.e2e.ts); a large screen zooms deeper
 * (the deepest zoom is MAX_ZOOM times the whole map, which is drawn larger there), so there the check is MIN_GAIN.
 */
export const MAX_MAGNIFICATION = 1.6;

/**
 * How many times sharper than the first picture the tiles must show the world at the deepest zoom, on any screen: the
 * two pictures are drawn at the same zoom, so this is the tiles' pixels to a map unit over the first picture's. Built
 * from NASA's 21600 pixel source the tiles have 3 pixels to the unit (sharpTiles.mjs), while the first picture shrinks
 * the crop's 1960 units to 2800 pixels across (1.43 to the unit): 2.1, less a little for rounding. Tiles built from the
 * 5400 pixel source would reach only about 1.5 and fail this.
 */
export const MIN_GAIN = 2.05;

const world = (area: Locator): Locator => area.locator(".dm-world");

/**
 * Wheel steps that reach the deepest zoom from anywhere: one step of 400 zooms in e^0.8, about 2.2 times
 * (gestures.ts `wheelFactor`), and the deepest view is MAX_ZOOM (4) times the whole map (fitTransform.ts), so two
 * steps reach it from the whole map; six leave room to spare. Each step waits for the browser to draw it, which took
 * long enough at 2560x1440 that 40 steps ran past a test's 30 s on CI (homeBoxCentre.e2e.ts).
 */
const DEEPEST_STEPS = 6;

/** Wheels in at the screen point (x, y), then waits for the view to settle (no will-change on the wrapper). */
export async function wheelToDeepest(page: Page, area: Locator, at: { x: number; y: number }): Promise<void> {
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < DEEPEST_STEPS; i++) await page.mouse.wheel(0, -400); // NOSONAR: await in a loop, one wheel step after another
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
