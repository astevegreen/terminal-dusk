// The country markers on the whole map and zoomed deep, measured as drawn at 844x390 and 1280x800 (follow-ups: the
// badges in Europe and the Middle East touched on the phone's whole map, #772): no two markers share screen area or
// touch (a hairline gap at least), and each stays clear of the map area's edge, Japan's included.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { startOnWholeMap, zoomDeep } from "./deepZoom.ts";
import { pulsesDone } from "./measure.ts";

type Box = { left: number; top: number; right: number; bottom: number };

/** What the whole map or the deep view shows: each marker's drawn plaque or badge on screen, and the map's view. */
const markers = (page: Page): Promise<{ named: { name: string; box: Box }[]; view: Box }> =>
  page.evaluate(() => {
    const boxOf = (el: Element): Box => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const named = [...document.querySelectorAll<HTMLElement>(".dm-marker")].flatMap((marker) => {
      const drawn = [...marker.querySelectorAll(".dm-plaque, .dm-badge")].find(
        (el) => el.getBoundingClientRect().width > 0,
      );
      return drawn === undefined ? [] : [{ name: marker.dataset["country"]!, box: boxOf(drawn) }];
    });
    return { named, view: boxOf(document.querySelector(".dm-view")!) };
  });

/** The least gap, in px, the markers must keep between each other: more than rounding, less than any real space. */
const GAP = 0.5;
const EDGE = 4;

/** Every pair of markers closer than GAP, and every marker closer than EDGE to the view's edge, as sentences. */
async function crowded(page: Page): Promise<string[]> {
  await pulsesDone(page);
  const { named, view } = await markers(page);
  const found: string[] = [];
  for (let i = 0; i < named.length; i++) {
    const a = named[i]!;
    const room = Math.min(
      a.box.left - view.left,
      a.box.top - view.top,
      view.right - a.box.right,
      view.bottom - a.box.bottom,
    );
    if (room < EDGE) found.push(`${a.name} is ${room.toFixed(1)} px from the edge`);
    for (const b of named.slice(i + 1)) {
      const apart = Math.max(
        a.box.left - b.box.right,
        b.box.left - a.box.right,
        a.box.top - b.box.bottom,
        b.box.top - a.box.bottom,
      );
      if (apart < GAP) found.push(`${a.name} and ${b.name} are ${apart.toFixed(2)} px apart`);
    }
  }
  return found;
}

test("on the whole map no two markers touch, and none is at the edge", async ({ page }) => {
  await startOnWholeMap(page);
  expect((await markers(page)).named).toHaveLength(42);
  expect(await crowded(page)).toEqual([]);
});

test("zoomed deep no two markers on the screen touch", async ({ page }) => {
  const area = await startOnWholeMap(page);
  await zoomDeep(page, area);
  // Markers cut off by the edge are not the question here: only the pairs.
  expect((await crowded(page)).filter((line) => line.includes("apart"))).toEqual([]);
});
