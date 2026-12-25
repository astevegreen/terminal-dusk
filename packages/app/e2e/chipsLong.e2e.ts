// The lasting chips at their largest (#1106): the longest card names of the shipped deck, first as few chips as the
// screen's tests show and then every marker beside a turn's cards. On a large screen they stand over the map's bottom
// left corner, so the player's own zoom or drag can put a country under one; its plaque is then put aside (#1087), and a
// drag must bring it back whole, with its own tap. On the test page with the real game view (e2e/notes/), at 1280x800
// and 2560x1440 (on a phone the chips have a row of their own, outside the map). The names come from the deck as it
// is, so a card change cannot make them shorter here without making them shorter in play.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { firstDeckCardName, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { wheelToDeepest } from "./deepZoom.ts";
import type { NotesPage } from "./notes/notes.tsx";
import { SWEEP_SIZES, sizedPage } from "./sweepSizes.ts";
import { underChips } from "./underChips.ts";

/** Every object inside a card's effect, at any depth, triggers and branches included. */
const stepsIn = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value)) return value.flatMap(stepsIn);
  if (value === null || typeof value !== "object") return [];
  const step = value as Record<string, unknown>;
  return [step, ...Object.values(step).flatMap(stepsIn)];
};

const CARDS = firstDeckRuleset.cards.map((card) => ({ id: card.id, steps: stepsIn(card) }));

/** The cards with a change that stays in force (a modifier or a reaction), longest name first. */
const LONGEST = CARDS.filter((c) => c.steps.some((s) => s["op"] === "modifier" || s["op"] === "trigger"))
  .map((c) => c.id)
  .sort((a, b) => firstDeckCardName(b).length - firstDeckCardName(a).length);

/** Every lasting marker the deck can set: they never end, so a long game can have them all up. */
const MARKERS = [
  ...new Set(
    CARDS.flatMap((c) =>
      c.steps.filter((s) => s["op"] === "marker" && s["lasting"] === true).map((s) => s["label"] as string),
    ),
  ),
];

/** As many cards' changes as one turn's plays can leave in force: two lead cards and two plays each. */
const A_TURN = 6;

const STATES = [
  { name: "the two longest names and a marker", cards: LONGEST.slice(0, 2), markers: MARKERS.slice(0, 1) },
  { name: "a turn's longest names and every marker", cards: LONGEST.slice(0, A_TURN), markers: MARKERS },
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
        ({ cards, markers }) => (window as unknown as { notesPage: NotesPage }).notesPage.setLasting(cards, markers),
        { cards: state.cards, markers: state.markers },
      );
      await expect(page.locator(".lasting-chip")).toHaveCount(state.cards.length + state.markers.length);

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
