// Zoomed in, the map picture stays sharp on every screen (#878). The owner, 3 Dec 2026: "Zooming creates a resolution
// nightmare ... Zooming will be an important feature on the mobile version of the app". At the deepest zoom, over
// Europe and over East Asia, at 844x390 with a screen of device scale 2 and 3, 1280x800 and 1920x1080: the sharper
// picture's tiles load for what is on the screen and show each pixel no larger than deepZoom.ts allows; on the whole
// map none loads. With SHARP_SHOTS set to a folder it saves the screenshots (the PR shows them).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { loadedSharpness, MAX_MAGNIFICATION, MIN_GAIN, sharpness, wheelToDeepest } from "./deepZoom.ts";
import { startSixRegionGame } from "./start.ts";
import { FIRST_PICTURE_WIDTH } from "../src/game/map/sharpTiles.ts";
import { CROP } from "../src/game/map/world/projection.ts";

const SHOTS = process.env["SHARP_SHOTS"];

/** A place's screen point at the whole map: its longitude and latitude through the crop and the wrapper's box. */
async function screenPoint(page: Page, lon: number, lat: number): Promise<{ x: number; y: number }> {
  const box = (await page.getByTestId("map-area").locator(".dm-world").boundingBox())!;
  const scale = box.width / ((CROP.east - CROP.west) * CROP.unitsPerDegree);
  return {
    x: box.x + (lon - CROP.west) * CROP.unitsPerDegree * scale,
    y: box.y + (CROP.north - lat) * CROP.unitsPerDegree * scale,
  };
}

/**
 * How many tiles are drawn, and how many of those have their file loaded. An empty tile drawn shows as a missing
 * picture's outline across the map on some screens (the owner's PC, 5 Dec 2026), so only loaded tiles may be drawn.
 */
const drawnTiles = (page: Page): Promise<{ drawn: number; drawnLoaded: number }> =>
  page.getByTestId("map-area").evaluate((el) => {
    const drawn = [...el.querySelectorAll<HTMLImageElement>("img.dm-sharp")].filter(
      (t) => getComputedStyle(t).visibility === "visible",
    );
    return { drawn: drawn.length, drawnLoaded: drawn.filter((t) => t.complete && t.naturalWidth > 0).length };
  });

/** Two animation frames, so the intersection observers have reported what the last zoom or scroll changed. */
const settle = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/**
 * A tile's first ask for its file: whether the view had settled then, whether the tile lay within reach, and whether
 * the map was shown larger than the first picture's own pixels.
 */
type Ask = { tile: number; settled: boolean; withinReach: boolean; zoomedIn: boolean };

/**
 * From now on, notes each tile's first ask for its file (its `src` set), as it happens: whether the view had settled
 * (no will-change on the wrapper), whether the tile's box lay within the observer's reach, 25% past the screen
 * (SharpTiles.tsx `rootMargin`; a box touching that edge counts, as it does for the observer), and whether the drawing
 * was zoomed in past the first picture (sharpTiles.ts `needsSharp`: its width in device pixels over that picture's).
 * A held tile is kept (`tilesToHold`), so a pause part-way through the zoom may rightly leave tiles held that the
 * deepest view no longer reaches; what may never happen is a tile asking while out of reach, before the map is zoomed
 * in, or in the middle of a wheel.
 */
const noteAsks = (page: Page): Promise<void> =>
  page.getByTestId("map-area").evaluate((el, firstWidth) => {
    const world = el.querySelector<HTMLElement>(".dm-world")!;
    const tiles = [...el.querySelectorAll<HTMLImageElement>("img.dm-sharp")];
    // The element SharpTiles measures: the tiles' parent.
    const drawing = tiles[0]!.parentElement!;
    const asks: Ask[] = [];
    (window as unknown as { sharpAsks: Ask[] }).sharpAsks = asks;
    new MutationObserver((changes) => {
      for (const change of changes) {
        const tile = tiles.indexOf(change.target as HTMLImageElement);
        if (tile < 0 || !tiles[tile]!.hasAttribute("src") || asks.some((a) => a.tile === tile)) continue;
        const reach = { x: window.innerWidth * 0.25, y: window.innerHeight * 0.25 };
        const r = tiles[tile]!.getBoundingClientRect();
        const withinReach =
          r.right >= -reach.x - 1 &&
          r.left <= window.innerWidth + reach.x + 1 &&
          r.bottom >= -reach.y - 1 &&
          r.top <= window.innerHeight + reach.y + 1;
        const zoomedIn = drawing.getBoundingClientRect().width * window.devicePixelRatio > firstWidth;
        asks.push({ tile, settled: world.style.willChange === "", withinReach, zoomedIn });
      }
    }).observe(el, { subtree: true, attributes: true, attributeFilter: ["src"] });
  }, FIRST_PICTURE_WIDTH);

const asksNoted = (page: Page): Promise<Ask[]> =>
  page.evaluate(() => (window as unknown as { sharpAsks: Ask[] }).sharpAsks);

const SCREENS = [
  { name: "844x390 at device scale 2", width: 844, height: 390, scale: 2 },
  { name: "844x390 at device scale 3", width: 844, height: 390, scale: 3 },
  { name: "1280x800", width: 1280, height: 800, scale: 1 },
  { name: "1920x1080", width: 1920, height: 1080, scale: 1 },
];
const PLACES = [
  { name: "Europe", lon: 10, lat: 50 },
  { name: "East Asia", lon: 120, lat: 35 },
];

for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({ deviceScaleFactor: screen.scale, viewport: { width: screen.width, height: screen.height } });

    for (const place of PLACES) {
      test(`zoomed all the way in over ${place.name}, the picture is shown at most ${MAX_MAGNIFICATION} times its own pixels`, async ({
        page,
      }, testInfo) => {
        const area = await startSixRegionGame(page);
        await expect(area.locator(".dm-world")).toHaveAttribute("style", /transform/);
        // The whole map holds the first picture alone: no tile has asked for its file.
        await expect(area.locator("img.dm-sharp:not([src])")).toHaveCount(8);
        expect(await drawnTiles(page)).toEqual({ drawn: 0, drawnLoaded: 0 });
        await noteAsks(page);
        await wheelToDeepest(page, area, await screenPoint(page, place.lon, place.lat));
        const s = await loadedSharpness(area);
        // The tiles on the screen are drawn once loaded (and any loaded just off it); the empty ones still are not.
        await expect.poll(async () => (await drawnTiles(page)).drawnLoaded).toBeGreaterThanOrEqual(s.onScreen);
        const d = await drawnTiles(page);
        expect(d.drawn).toBe(d.drawnLoaded);
        testInfo.annotations.push({ type: "sharpness", description: JSON.stringify(s) });
        expect(s.worst).toBeLessThanOrEqual(MAX_MAGNIFICATION);
        // Sharper than the first picture would have been, which loses at the deepest zoom on every screen but a small one,
        // by all the tiles' pixels.
        expect(s.worst).toBeLessThan(s.first);
        expect(s.first / s.worst).toBeGreaterThanOrEqual(MIN_GAIN);
        // A tile off the screen has not been fetched: the observers have run by now (the tiles on the screen loaded), so
        // the tiles holding a file are counted by `img.dm-sharp[src]`, not by their boxes. Each of them asked for its file
        // only while the view had settled, zoomed in, with it within the observer's reach, 25% past the screen's edges;
        // the view may have settled part-way in (a pause longer than WHEEL_SETTLE_MS between wheel steps on a slow
        // machine), and what loaded there stays. A regression that asked for every tile, asked before the map was zoomed
        // in, or loaded during a wheel, would show here.
        expect(s.onScreen).toBeLessThan(8);
        await settle(page);
        const held = await area
          .locator("img.dm-sharp")
          .evaluateAll((tiles) => tiles.flatMap((t, i) => (t.hasAttribute("src") ? [i] : [])));
        expect(held.length).toBeGreaterThanOrEqual(s.onScreen);
        const asks = await asksNoted(page);
        expect(asks.map((a) => a.tile).sort((a, b) => a - b)).toEqual(held);
        expect(asks.filter((a) => !a.settled || !a.withinReach || !a.zoomedIn)).toEqual([]);
        const png = await page.screenshot(
          SHOTS
            ? {
                path: `${SHOTS}/${screen.name}-${place.name}.png`.replaceAll(" ", "-"),
              }
            : {},
        );
        await testInfo.attach(`${place.name} at ${screen.name}`, { body: png, contentType: "image/png" });
      });
    }
  });
}

test.describe("on a screen of device scale 3", () => {
  test.use({ deviceScaleFactor: 3 });
  test("zoomed back out, what loaded stays and nothing more is asked for", async ({ page }) => {
    const area = await startSixRegionGame(page);
    await expect(area.locator(".dm-world")).toHaveAttribute("style", /transform/);
    await wheelToDeepest(page, area, await screenPoint(page, 10, 50));
    const deep = await loadedSharpness(area);
    const held = await area.locator("img.dm-sharp[src]").count();
    expect(held).toBeGreaterThanOrEqual(deep.onScreen);
    await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
    await expect.poll(async () => (await sharpness(area)).onScreen).toBeGreaterThan(0);
    // The observers see the tile that is on screen again only after a frame or two: wait for them before counting.
    await settle(page);
    expect(await area.locator("img.dm-sharp[src]").count()).toBe(held);
  });
});
