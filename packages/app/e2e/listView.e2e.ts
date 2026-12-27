// The List and what stands around it (27 Dec 2026 playtest), on a phone and a large screen: the lasting chips, the recap
// of the rival's move and the folded card's tab cover none of it, scrolled to its end included; and the recap over the
// whole map keeps off the regions' names, the home boxes and the countries.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { MOST, putBeside, setInForce } from "./chipsRow.ts";
import { shoot } from "./measure.ts";
import type { NotesPage } from "./notes/notes.tsx";

const call = (page: Page, what: "aiMove" | "setPicking"): Promise<void> =>
  page.evaluate((w) => (window as unknown as { notesPage: NotesPage }).notesPage[w](), what);

async function open(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("move.speed", "instant"));
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** The pieces of `under` that show and lie under any of `over`, by their words. */
const covered = (page: Page, under: string, over: string): Promise<string[]> =>
  page.evaluate(
    ([below, above]) => {
      const map = document.querySelector('[data-testid="map-area"]')!.getBoundingClientRect();
      const boxes = (selector: string): [Element, DOMRect][] =>
        [...document.querySelectorAll(selector)]
          .filter((el) => getComputedStyle(el).visibility !== "hidden")
          .map((el): [Element, DOMRect] => [el, el.getBoundingClientRect()])
          .filter(([, r]) => r.width > 0 && r.height > 0);
      const tops = boxes(above!);
      return boxes(below!)
        .filter(([, r]) => r.bottom > map.top + 1 && r.top < map.bottom - 1)
        .filter(([, r]) =>
          tops.some(
            ([, t]) => t.left < r.right - 1 && t.right > r.left + 1 && t.top < r.bottom - 1 && t.bottom > r.top + 1,
          ),
        )
        .map(([el]) => (el.textContent ?? "").slice(0, 40));
    },
    [under, over],
  );

const OVER_THE_LIST = ".lasting-chips > li:not([data-out]) > *, .move-notes, .game-played-tab";

test("nothing covers the List, at its top or its end, with the chips, the recap and the card's tab up", async ({
  page,
}, testInfo) => {
  await open(page);
  await setInForce(page, MOST[0]!);
  await call(page, "aiMove");
  await expect(page.getByTestId("move-summary")).toBeVisible();
  await call(page, "setPicking");
  await putBeside(page, ["tab"]);
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.locator(".map-pick").first()).toBeVisible();
  // The strip the game keeps above the hand hides the List's lines that scroll past it, so only the chips and the recap
  // count at the top; at the end the last line clears the tab too.
  expect(await covered(page, ".map-badge, .map-region h3 button", ".lasting-chips > li > *, .move-notes")).toEqual([]);
  await shoot(page, testInfo, "list", "top");
  await page.getByTestId("map-area").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const last = ".map-region:last-of-type .map-badge";
  expect(await covered(page, last, OVER_THE_LIST)).toEqual([]);
  await shoot(page, testInfo, "list", "end");
  const chips = await page.locator(".lasting-dock").boundingBox();
  const notes = await page.locator(".move-notes").boundingBox();
  expect(notes!.x + notes!.width, "the recap ends before the chips").toBeLessThanOrEqual(chips!.x + 1);
});

test("the recap over the whole map covers no region's name, home box or country, however long it is", async ({
  page,
}, testInfo) => {
  await open(page);
  await call(page, "aiMove");
  await expect(page.getByTestId("move-summary")).toBeVisible();
  await page.locator(".move-recap").evaluate((el) => {
    for (const line of ["Intervened in Poland, drew 2: LIO -1, SAE +2.", "Realigned Japan, 5 to 4: LIO -1."])
      for (let i = 0; i < 4; i++) {
        const span = document.createElement("span");
        span.textContent = line;
        el.append(span);
      }
  });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await shoot(page, testInfo, "recap", "whole-map");
  expect(await covered(page, ".dm-label, .dm-home, .dm-plaque, .dm-badge, .dm-tools > button", ".move-notes")).toEqual(
    [],
  );
});

test("the List stays at its end after a point placed there, and keeps its height while the point is shown", async ({
  page,
}) => {
  await open(page);
  await call(page, "setPicking");
  await page.getByRole("button", { name: "List", exact: true }).click();
  const area = page.getByTestId("map-area");
  await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const at = await area.evaluate((el) => el.scrollTop);
  expect(at).toBeGreaterThan(0);
  const height = await area.evaluate((el) => el.scrollHeight);
  await page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage.placeAgain());
  expect(await area.evaluate((el) => [el.scrollTop, el.scrollHeight])).toEqual([at, height]);
});
