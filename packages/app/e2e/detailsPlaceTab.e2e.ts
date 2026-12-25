// A country's details box with a card in play (#839, #775), at 844x390 and 1280x800, and again on a shorter screen:
// the card folds to its tab at the map's foot when the map is tapped, and the box stays above that tab. Where the box
// is taller than what shows of the map it scrolls inside itself, and its name and Close button stay at its top.
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { test } from "./frozenDeck.ts";
import { answerOnce, nextDecision, playedCard } from "./answer.ts";
import { mapForm, nextFrames, tapMiddle, tapRegion } from "./mapTaps.ts";
import { box } from "./measure.ts";
import { startSixRegionGame } from "./start.ts";

// Every test here plays one known game, on the frozen deck (frozenDeck.ts) so a card change does not move it. An
// unseeded game can show its first card in play with lasting-change chips enough to draw the whole map's regions under
// 44 px, where they hide by design (#772), and then there is no region to tap: it failed CI (Dec 2026). The seed also
// asks a short question at that card. A long one ("the rival's event happens before or after…") wraps to a second line
// in CI's fonts, which moves the countries down twice as far as the middles and leaves none between them, which the
// last test needs.
const SEED = 4;

const marker = (page: Page, country: string): Locator =>
  page.getByTestId("map-area").locator(`.dm-marker[data-country="${country}"]`);

/** What `locator` shows at its middle: the thing itself (or a part of it), not something laid over it. */
const onTop = (locator: Locator): Promise<boolean> =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && el.contains(hit);
  });

/**
 * Folds the open card to its tab and waits until the fold has finished: the card gone, the tab drawn, and two frames
 * after, so the map has measured the room the tab leaves it. A zoom made before that fits the map without the tab, and
 * a country can land under it (#937: the box was then checked against a tab it had not been placed for).
 */
async function foldToTab(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(playedCard(page)).toHaveCount(0);
  await expect(page.getByTestId("played-tab")).toBeVisible();
  await nextFrames(page);
}

/**
 * Plays on until a card is in play, open over the map: a tap on the map then folds it to the tab. It looks once a
 * decision waits: looked at sooner, the card may not be drawn yet, or the lead cards may still hide it, and the step
 * would answer the very card it looks for.
 */
async function reachCardInPlay(page: Page): Promise<void> {
  for (let step = 0; step < 40; step++) {
    await nextDecision(page);
    if (await playedCard(page).isVisible()) return;
    await answerOnce(page);
  }
  throw new Error("no card came into play");
}

for (const tall of [false, true]) {
  for (const country of ["belarus", "ukraine"]) {
    test(`with a card in play${tall ? " and a box taller than the map" : ""}, ${country}'s box stays above the tab and Close can be tapped`, async ({
      page,
    }) => {
      await startSixRegionGame(page, SEED);
      await reachCardInPlay(page);
      // Escape folds the open card to its tab at the map's foot.
      await foldToTab(page);
      // The box made taller than any map area: it can only scroll inside itself.
      if (tall)
        await page.addStyleTag({ content: ".dm-details-box .dm-details-control { margin: 300px 0 !important; }" });
      await tapRegion(page, "Europe");
      await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
      const tab = page.getByTestId("played-tab");
      await expect(tab).toBeVisible();
      const flag = marker(page, country);
      const name = (await flag.getAttribute("title"))!;
      await tapMiddle(page, flag);
      const details = page.getByTestId("map-area").getByRole("dialog", { name });
      await expect(details).toBeVisible();

      const b = await box(details);
      const area = await box(page.getByTestId("map-area").locator(".dm-view"));
      const header = await page.locator(".dm-header").evaluate((el) => el.getBoundingClientRect().bottom);
      const tabTop = (await box(tab)).top;
      expect(b.left).toBeGreaterThanOrEqual(area.left - 1);
      expect(b.right).toBeLessThanOrEqual(area.right + 1);
      expect(b.top, "below the header").toBeGreaterThanOrEqual(Math.max(area.top, header) - 1);
      expect(b.bottom, "above the tab").toBeLessThanOrEqual(tabTop + 1);
      expect(await onTop(details.getByRole("heading", { name })), "the name is not covered").toBe(true);

      // Where the box is taller than what shows, it scrolls inside itself: scrolled to its end, the name and Close stay.
      const close = details.getByRole("button", { name: "Close" });
      if (tall) {
        const scrolled = await details.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
          return el.scrollTop;
        });
        expect(scrolled, "the tall box scrolled").toBeGreaterThan(0);
        expect(await onTop(details.getByRole("heading", { name })), "the name stays while it scrolls").toBe(true);
      }
      const c = await box(close);
      expect(c.height).toBeGreaterThanOrEqual(43.99);
      expect(c.bottom, "Close above the tab").toBeLessThanOrEqual(tabTop + 1);
      expect(await onTop(close), "nothing over Close").toBe(true);
      if (tall) {
        const scrolls = await details.evaluate((el) => el.scrollHeight > el.clientHeight);
        expect(scrolls, "the tall box scrolls inside itself").toBe(true);
      }
      await close.click();
      await expect(details).toBeHidden();
    });
  }
}

// Up or down is chosen from the middle of the whole map area, not of the part the tab leaves (#839): with a card in
// play folded to its tab, a country whose centre lies between the two middles still opens its box DOWN, as it did
// before the tab was counted, and the box still fits. (ZoomableMap passes the split; detailsPlace.test.ts covers the
// function.) Only where the whole map shows plaques; a phone's badge would zoom instead.
test("with a card in play, a country between the two middles still opens its box down, and the box fits above the tab", async ({
  page,
}) => {
  // Skipped on a phone, on purpose: its whole map shows badges, which zoom instead of opening, so nothing to check.
  test.skip(page.viewportSize()!.width < 1000, "a phone's whole map shows badges");
  await startSixRegionGame(page, SEED);
  await reachCardInPlay(page);
  await foldToTab(page);
  const tab = page.getByTestId("played-tab");
  await expect(tab).toBeVisible();
  await expect(page.getByRole("region", { name: "Prompt" }), "the seed's short question").toContainText(
    "spend all 2 points on one action",
  );
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  // Measured again until the map has settled after the fold: on CI one early measure caught it mid-fit (19 Dec 2026).
  const countriesBetween = async (): Promise<string[]> => {
    const area = await box(page.getByTestId("map-area").locator(".dm-view"));
    const tabRoom = area.bottom - (await box(tab)).top + 8;
    const fullMid = (area.top + area.bottom) / 2;
    const shortMid = fullMid - tabRoom / 2;
    return page
      .getByTestId("map-area")
      .locator(".dm-marker")
      .evaluateAll(
        (all, [low, high]) =>
          all
            .map((m) => {
              const r = m.querySelector("button")!.getBoundingClientRect();
              return { id: m.getAttribute("data-country")!, y: r.top + r.height / 2 };
            })
            .filter((c) => c.y > low! + 4 && c.y < high! - 4)
            .map((c) => c.id),
        [shortMid, fullMid],
      );
  };
  await expect
    .poll(async () => (await countriesBetween()).length, { message: "a country lies between the two middles" })
    .toBeGreaterThan(0);
  const between = await countriesBetween();
  expect(between.length, "a country lies between the two middles").toBeGreaterThan(0);

  const flag = marker(page, between[0]!);
  const name = (await flag.getAttribute("title"))!;
  await tapMiddle(page, flag);
  const details = page.getByTestId("map-area").getByRole("dialog", { name });
  await expect(details).toBeVisible();
  await expect(page.locator(".dm-details")).toHaveAttribute("data-grow", "down");
  const b = await box(details);
  const area = await box(page.getByTestId("map-area").locator(".dm-view"));
  expect(b.top).toBeGreaterThanOrEqual(area.top - 1);
  expect(b.bottom, "above the tab").toBeLessThanOrEqual((await box(tab)).top + 1);
});
