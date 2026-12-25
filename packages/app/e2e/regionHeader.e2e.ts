// The region header (#773; docs/design/screen-layout.md) in the six-region game against the AI at both configured
// sizes (844x390 and 1280x800): zoomed in past the whole map it shows under the status strip and the thin banner, at
// most 42 px tall (50), and says the region and both sides' standing; its arrows are 44 px tap targets that step
// through the six regions and wrap, by mouse and keyboard; none of the shown region's countries lies under it in any
// region's view; and a badge tapped during a decision brings it up too. A screenshot of each size is saved in the
// test's output folder and attached.
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { test } from "./frozenDeck.ts";
import {
  answerOnce,
  choiceButtons,
  closeOpeningPanel,
  countryButtons,
  playFromStrip,
  questionIdOf,
  nextDecision,
} from "./answer.ts";
import { mapForm, tapMiddle, tapRegion } from "./mapTaps.ts";
import { shoot } from "./measure.ts";
import { startSixRegionGame } from "./start.ts";

/** The regions in the order the arrows step through them. */
const REGIONS = [
  "The Americas",
  "Europe",
  "Middle East and North Africa",
  "Sub-Saharan Africa",
  "Eastern Europe and Central Asia",
  "East and South Asia",
];

const phone = (page: Page): boolean => page.viewportSize()!.width < 1000;
const header = (page: Page): Locator => page.getByRole("navigation", { name: "Region shown" });
const shownName = (page: Page): Locator => header(page).locator("[data-current] strong");
const shownLine = (page: Page): Locator => header(page).locator("[data-current] span");
const arrow = (page: Page, name: "Previous region" | "Next region"): Locator =>
  header(page).getByRole("button", { name, exact: true });
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

/** The seed of the game zoomed into (fixRandom): its opening leaves SAE ahead in Europe (1 did until the AI's opening
 *  varied, #1104; 2 did until the bid's winner chose its order, #1097, and does again; 4 until the guess of the rival's
 *  hand kept to the eras already started, #1162). */
// Played on the frozen deck (frozenDeck.ts), so a card change does not move the game.
const SEED = 2;

/** Starts the game and zooms into `region` from the whole map. */
async function zoomInto(page: Page, region: string): Promise<Locator> {
  const map = await startSixRegionGame(page, SEED);
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  await expect(header(page)).toBeHidden();
  await tapRegion(page, region);
  await expect(header(page)).toBeVisible();
  return map;
}

/**
 * The countries of the region the header names, as drawn (plaque or badge): how many there are, and which of them
 * share screen area with the header or one of its arrows, or reach past the map area. A neighbouring region's
 * countries may pass behind the header, as the map runs on under every bar (Decision (architect) on #773).
 */
async function shownCountries(page: Page): Promise<{ drawn: number; under: string[]; outside: string[] }> {
  const region = (await shownName(page).textContent())!;
  return page.evaluate((name) => {
    const parts = [...document.querySelectorAll(".dm-header, .dm-step")].map((el) => el.getBoundingClientRect());
    const area = document.querySelector(".dm-view")!.getBoundingClientRect();
    const mine = [...document.querySelectorAll<HTMLElement>(".dm-marker")]
      .filter((marker) => marker.querySelector(".dm-sr")!.textContent!.includes(`: ${name}, LIO `))
      .flatMap((marker) =>
        [...marker.querySelectorAll(".dm-plaque, .dm-badge")]
          .map((el) => ({ id: marker.dataset["country"]!, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0),
      );
    const meets = (r: DOMRect, p: DOMRect) =>
      r.left < p.right && p.left < r.right && r.top < p.bottom && p.top < r.bottom;
    return {
      drawn: mine.length,
      under: mine.filter(({ r }) => parts.some((p) => meets(r, p))).map(({ id }) => id),
      outside: mine
        .filter(({ r }) => r.left < area.left || r.top < area.top || r.right > area.right || r.bottom > area.bottom)
        .map(({ id }) => id),
    };
  }, region);
}

/** Checks that every country of the shown region is drawn on the map area, clear of the header. */
async function expectClearOfHeader(page: Page, region: string): Promise<void> {
  await expect(shownName(page)).toHaveText(region);
  const { drawn, under, outside } = await shownCountries(page);
  expect(drawn, region).toBeGreaterThan(0);
  expect(under, `${region}: under the header`).toEqual([]);
  expect(outside, `${region}: off the map area`).toEqual([]);
}

test("the header sits under the strip and banner, low enough, and says the region and both sides' standing", async ({
  page,
}, testInfo) => {
  await zoomInto(page, "Europe");
  await expect(shownName(page)).toHaveText("Europe");
  // Turn 1's first decision, after the seed's opening (#1073): SAE's opening influence puts it ahead in Europe, and LIO
  // placed none of its own there.
  await expect(shownLine(page)).toHaveText("LIO not present, 0 · SAE ahead, 6");
  const box = await boxOf(header(page));
  expect(box.height).toBeLessThanOrEqual(phone(page) ? 42 : 50);
  for (const above of [page.getByTestId("status-bar"), page.getByTestId("prompt")]) {
    const other = await boxOf(above);
    expect(box.y).toBeGreaterThanOrEqual(other.y + other.height - 0.5);
  }
  // Neither the name nor the standing is cut off.
  const cutOff = await header(page)
    .locator("[data-current] > *")
    .evaluateAll((parts) => parts.filter((p) => p.scrollWidth > p.clientWidth + 1).map((p) => p.textContent));
  expect(cutOff).toEqual([]);
  await shoot(page, testInfo, "773", "europe");
});

test("each arrow's tap target is at least 44 by 44 px, and answers across all of it", async ({ page }) => {
  await zoomInto(page, "Europe");
  for (const name of ["Previous region", "Next region"] as const) {
    const box = await boxOf(arrow(page, name));
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    // Every corner of the target is the arrow's, even where it reaches past the header's edge.
    const hits = await arrow(page, name).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.left + 1, r.right - 1].flatMap((x) =>
        [r.top + 1, r.bottom - 1].map((y) => el.contains(document.elementFromPoint(x, y))),
      );
    });
    expect(hits).toEqual([true, true, true, true]);
  }
});

test("the arrows step through all six regions and wrap both ways, none of a region's countries under the header", async ({
  page,
}, testInfo) => {
  await zoomInto(page, "The Americas");
  for (let i = 0; i < REGIONS.length; i++) {
    await expectClearOfHeader(page, REGIONS[i]!);
    await expect(shownLine(page)).toHaveText(/^LIO .+, \d+ · SAE .+, \d+$/);
    await shoot(page, testInfo, "773", `region-${i + 1}`);
    await arrow(page, "Next region").click();
  }
  // Wrapped forward to the first, then back to the last and on through all of them.
  await expect(shownName(page)).toHaveText(REGIONS[0]!);
  for (let i = REGIONS.length - 1; i >= 0; i--) {
    await arrow(page, "Previous region").click();
    await expectClearOfHeader(page, REGIONS[i]!);
  }
});

test("the arrows are reached by Tab and pressed with Enter or Space", async ({ page }) => {
  const map = await zoomInto(page, "Europe");
  await map.getByRole("button", { name: "Whole map", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(arrow(page, "Previous region")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(shownName(page)).toHaveText("The Americas");
  await page.keyboard.press("Tab");
  await expect(arrow(page, "Next region")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(shownName(page)).toHaveText("Europe");
  await page.keyboard.press("Enter");
  await expect(shownName(page)).toHaveText("Middle East and North Africa");
});

test("a glowing badge tapped during a decision zooms in with the header, its region's countries clear of it", async ({
  page,
}, testInfo) => {
  // Only a phone's whole map draws badges, whose tap zooms (#772), so both projects check this at the phone's size.
  await page.setViewportSize({ width: 844, height: 390 });
  const map = await startSixRegionGame(page);
  const prompt = page.getByTestId("prompt");
  for (let step = 0; step < 80; step++) {
    await nextDecision(page);
    await closeOpeningPanel(page);
    if (/: place 1 influence/.test((await prompt.textContent()) ?? "")) break;
    // "Place influence" is above the hand, or on the card in play after a play (#775).
    const place = choiceButtons(page).getByText("Place influence", { exact: true });
    if (await place.isVisible()) await place.click();
    else if ((await choiceButtons(page).count()) === 0 && (await countryButtons(page).count()) === 0)
      await playFromStrip(page);
    else await answerOnce(page);
  }
  await expect(prompt).toContainText(/: place 1 influence/);
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  await expect(header(page)).toBeHidden();
  const glowing = countryButtons(page).first();
  const question = await questionIdOf(page);
  await tapMiddle(page, glowing);
  await expect(header(page)).toBeVisible();
  await expect(shownName(page)).toHaveText(new RegExp(`^(${REGIONS.join("|")})$`));
  expect(await questionIdOf(page)).toBe(question);
  await shoot(page, testInfo, "773", "focus");
  await expectClearOfHeader(page, (await shownName(page).textContent())!);
});
