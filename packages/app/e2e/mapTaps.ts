// Shared reading and tapping of the drawn map for the Playwright tests (not a test file). Since #772 each country is
// drawn as a plaque or a badge at the same size on screen at every zoom, and its marker is its tap target (at least
// 44 px each way), so on a zoomed-out map the countries cover much of each region. The wrapper says which form shows
// and whether the view is the whole map, once the view settles (mapControl.ts).
import type { Locator, Page } from "@playwright/test";
import { RESIZE_TAP_GUARD_MS } from "../src/game/map/mapControl.ts";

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

/** The map area's height as each page last showed it: a mark that changes with the height, and since when it stood. */
const heights = new WeakMap<Page, { mark: number; since: number }>();

/** A number that stays while the map area keeps its height, and is another after every change; null with no map. */
const heightMark = (page: Page): Promise<number | null> =>
  page.evaluate(() => {
    type Watched = Element & { heightMark?: number };
    const view: Watched | null = document.querySelector('[data-testid="map-area"] .dm-view');
    if (view === null) return null;
    if (view.heightMark === undefined) {
      let height = view.clientHeight;
      view.heightMark = Math.random();
      new ResizeObserver(() => {
        if (view.clientHeight === height) return;
        height = view.clientHeight;
        view.heightMark = Math.random();
      }).observe(view);
    }
    return view.heightMark;
  });

/**
 * Waits until the map area has kept its height for longer than the app's tap guard. For RESIZE_TAP_GUARD_MS after the
 * height changes the app drops a tap aimed where another country stood before; no person re-aims that fast, but a test
 * does, and its tap would be lost. A new height can also turn plaques into badges, so a test that reads the form first
 * waits here before it reads. The first call on a map watches its height from then on, so later calls seldom wait. The
 * time is the test's own: some pages run with a stopped clock, on which a wait would never end.
 */
export async function steadyMap(page: Page): Promise<void> {
  for (;;) {
    const mark = await heightMark(page);
    if (mark === null) return;
    const known = heights.get(page);
    const since = known?.mark === mark ? known.since : performance.now();
    heights.set(page, { mark, since });
    const left = since + RESIZE_TAP_GUARD_MS + 50 - performance.now();
    if (left <= 0) return;
    await new Promise((done) => setTimeout(done, left));
  }
}

/** Taps the middle of `target` with a finger: where two countries' targets overlap there, the app sends the tap to the
 *  nearer centre, which is this one. */
export async function tapMiddle(page: Page, target: Locator): Promise<void> {
  await steadyMap(page);
  const box = await target.boundingBox();
  if (box === null) throw new Error("nothing to tap");
  await fingerTap(page, box.x + box.width / 2, box.y + box.height / 2);
}

/**
 * Taps the region named `name` where no country covers it, as a player taps a region's open ground (a tap on a
 * country there does the country's own thing). Throws when every spot of it in view is covered.
 */
export async function tapRegion(page: Page, name: string): Promise<void> {
  // A region Escalation has closed is named "<name> (closed)", and a tap on it zooms just the same: which regions are
  // closed depends on how far the game went, so either name is the region.
  // (The region names are plain words, so they need no escaping in the pattern.)
  const closedName = new RegExp(String.raw`^${name}( \(closed\))?$`);
  const region = page.getByTestId("map-area").getByRole("button", { name: closedName });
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

/**
 * Starts recording the view's scale each time it changes, and returns what to ask afterwards: the scales set while the
 * question asked at the start was still on the banner, and those set once it was gone. A tap that picks answers, and
 * the map moves for the rival's reply only once the answer is taken, at a time that depends on the machine (#885: it
 * goes to the reply's region and back to the whole map when the reply ends); a tap that zooms or pans leaves the
 * question where it is. So the first list is what the tap itself did, and the second is the app's own moves.
 */
export async function watchViewMoves(
  page: Page,
): Promise<() => Promise<{ whileAsked: number[]; afterwards: number[] }>> {
  await page.evaluate(() => {
    const world = document.querySelector<HTMLElement>(".dm-world")!;
    const prompt = document.querySelector('[data-testid="prompt"]')!;
    const question = (): string | null => prompt.querySelector(".decision-question > span[id]")?.id ?? null;
    const asked = question();
    const scaleNow = (): number => Number(/scale\(([\d.e-]+)\)/.exec(world.style.transform)?.[1]);
    const seen = { whileAsked: [] as number[], afterwards: [] as number[] };
    // The map writes its style again for a view it already shows (a settle, will-change): only a new scale is a move.
    let last = scaleNow();
    new MutationObserver(() => {
      const scale = scaleNow();
      if (scale === last) return;
      last = scale;
      // A change that came with the answer counts as after it: the tap's own moves come with the question still there.
      (question() === asked ? seen.whileAsked : seen.afterwards).push(scale);
    }).observe(world, { attributes: true, attributeFilter: ["style"] });
    (window as unknown as { viewMoves: typeof seen }).viewMoves = seen;
  });
  return () =>
    page.evaluate(() => (window as unknown as { viewMoves: { whileAsked: number[]; afterwards: number[] } }).viewMoves);
}

/** Waits until the page has drawn two more frames: anything a tap, a click or a drag's end set off has run by then. */
export const nextFrames = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
