// The lasting chips at their largest (#1106): the longest card names of the deck, first two of them and a marker, then
// six and every lasting marker. On a large screen they stand over the map's bottom left corner, so the player's own zoom
// or drag can put a country under one; its plaque is then put aside (#1087), and a drag must bring it back whole, with
// its own tap. On the test page with the real game view (e2e/notes/), at 1280x800 and 2560x1440 (on a phone the chips
// have a row of their own, outside the map). The chips are a fixed list, so no card change can make them shorter and
// hide a fault.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { wheelToDeepest } from "./deepZoom.ts";
import type { NotesPage } from "./notes/notes.tsx";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";
import { underChips } from "./underChips.ts";

/**
 * The longest names of the deck's cards whose change stays in force, and every lasting marker's name, as the shipped
 * deck had them on 25 December 2026. Written out here, and put on the page as chips by their text, so that no card
 * change alters what this test shows.
 */
const CARDS = [
  "Chinese Anti-Satellite Test 2007",
  "Arrest of Aldrich Ames 1994",
  "Cuba's Special Period 1993",
  "First Crew on the ISS 2000",
  "Srebrenica and Dayton 1995",
  "IPCC Report and Nobel 2007",
];
const MARKERS = [
  "Union founded",
  "Hollow assurance",
  "Kosovo War",
  "Intervention fatigue",
  "One country, two systems",
  "Korean Crisis",
  "Embassy Bombings",
  "Coalition fractures",
  "Programme revealed",
  "Precedent set",
  "Proxy war",
];

const STATES = [
  { name: "the two longest names and a marker", chips: [...CARDS.slice(0, 2), ...MARKERS.slice(0, 1)] },
  { name: "six long names and every marker", chips: [...CARDS, ...MARKERS] },
];

/** A country near the middle of the world, so a drag can put it anywhere on the view. */
const COUNTRY = "nigeria";

/** Drags the map by (dx, dy) screen px, in strokes short enough to stay on the screen, from the view's middle. */
async function drag(page: Page, dx: number, dy: number): Promise<void> {
  const view = (await page.locator(".dm-view").boundingBox())!;
  const from = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const strokes = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 300));
  for (let i = 0; i < strokes; i++) {
    await page.mouse.move(from.x, from.y); // NOSONAR: await in a loop, one stroke after another
    await page.mouse.down(); // NOSONAR
    await page.mouse.move(from.x + dx / strokes, from.y + dy / strokes, { steps: 4 }); // NOSONAR
    await page.mouse.up(); // NOSONAR
  }
}

const middleOf = async (page: Page, selector: string): Promise<{ x: number; y: number }> => {
  const box = (await page.locator(selector).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

for (const size of SWEEP_SIZES.slice(2)) {
  for (const state of STATES) {
    test(`a country under a chip can be dragged clear, with ${state.name}, at ${size.name}`, async ({
      browser,
      baseURL,
    }) => {
      test.setTimeout(120_000);
      const page = await sizedPage(browser, baseURL!, size);
      await page.goto("/e2e/notes/index.html");
      const area = page.getByTestId("map-area");
      await expect(area).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(
        (chips) => (window as unknown as { notesPage: NotesPage }).notesPage.setLasting(chips),
        state.chips,
      );
      await expect(page.locator(".lasting-chip")).toHaveCount(state.chips.length);

      const view = (await area.locator(".dm-view").boundingBox())!;
      await wheelToDeepest(page, area, { x: view.x + view.width / 2, y: view.y + view.height / 2 });
      // Drag the country onto the last chip, in the lowest row wherever the names have put it: as low as that with its
      // plaque still above the hand strip, so that only the chips can be why the plaque is put aside.
      const marker = area.locator(`.dm-marker[data-country="${COUNTRY}"]`);
      const chip = await middleOf(page, ".lasting-chips li:last-child .lasting-chip");
      const at = await middleOf(page, `.dm-marker[data-country="${COUNTRY}"]`);
      const height = (await marker.locator(".dm-plaque").boundingBox())!.height;
      await drag(page, chip.x - at.x, Math.min(chip.y, view.y + view.height - height / 2 - 2) - at.y);
      await expect.poll(() => underChips(page), { message: "dragged under a chip" }).toContain(COUNTRY);
      await expect(marker, "its plaque is put aside, not cut by the chip").toHaveAttribute("data-covered", "true");

      // A drag up, a plaque's height clear of the chips' top, brings it back whole, and it takes its own tap again.
      const top = (await page.locator(".lasting-chips").boundingBox())!.y;
      const under = await middleOf(page, `.dm-marker[data-country="${COUNTRY}"]`);
      await drag(page, 0, top - height - under.y);
      await expect(marker).not.toHaveAttribute("data-covered", "true");
      await expect.poll(() => underChips(page)).not.toContain(COUNTRY);
      const clear = await middleOf(page, `.dm-marker[data-country="${COUNTRY}"]`);
      const takes = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest<HTMLElement>(".dm-marker")?.dataset["country"],
        clear,
      );
      expect(takes).toBe(COUNTRY);
      await page.context().close();
    });
  }
}
