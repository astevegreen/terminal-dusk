// Choosing countries by tapping them on the map (L7, #487), in the six-region game against the AI at both configured
// sizes (844x390 and 1280x800): a placing, a realignment and an intervention are each answered by tapping a glowing
// country; a tap on a dim country opens its details box (#772), and neither it nor a drag across a glowing one ever
// answers; a country's tap target is at least 44 px tall when it answers, and a glowing badge on the whole map first
// zooms into its region (#772); the banner names countries, never ids; the keyboard picks with Tab and Enter; and the
// List still answers. Screenshots of a placing are saved and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page, TestInfo } from "@playwright/test";
import {
  answerOnce,
  answeredOrRefused,
  countryButtons,
  choiceButtons,
  decisionButtons,
  playFromStrip,
  questionIdOf,
  tapCountry,
  nextDecision,
  playedTab,
} from "./answer.ts";
import { mapForm, nextFrames, tapMiddle, watchViewMoves } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

/** The thin banner, where the question and its hint read (#770); its answers stay in the decision's region. */
const banner = (page: Page): Locator => page.getByTestId("prompt");
const bannerText = async (page: Page): Promise<string> => (await banner(page).textContent()) ?? "";
const MENU = /: spend all \d+ points? on one action/;
const PLACING = /: place 1 influence \(\d+ points? left\)/;
const REALIGN = /: realign \(\d+ attempts? left\)/;
/** A seed whose game offers LIO an intervention and a realignment well before it can end (#505; 1 did until the AI's
 *  opening varied, #1104; 2 until the guess of the rival's hand kept to the eras already started, #1162). */
const INTERVENE_SEED = 3;

async function shoot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const viewport = page.viewportSize()!;
  const path = testInfo.outputPath(`l7-${name}-${viewport.width}.png`);
  await page.screenshot({ path });
  await testInfo.attach(`${name} ${viewport.width}x${viewport.height}`, { path, contentType: "image/png" });
  const shots = process.env["L7_SHOTS"];
  if (shots !== undefined) await page.screenshot({ path: `${shots}/l7-${name}-${viewport.width}.png` });
}

/** Answers LIO's decisions, playing cards for their points, until the banner asks `asked`. */
async function playUntil(page: Page, asked: RegExp, choose?: (names: string[]) => string | undefined): Promise<void> {
  for (let step = 0; step < 80; step++) {
    await nextDecision(page);
    const text = await bannerText(page);
    if (asked.test(text)) return;
    const names = await choiceButtons(page).allTextContents();
    const pick = choose?.(names);
    if (pick !== undefined) {
      const question = await questionIdOf(page);
      await choiceButtons(page).getByText(pick, { exact: true }).click();
      await answeredOrRefused(page, question);
    } else if (names.length === 0 && (await countryButtons(page).count()) === 0) await playFromStrip(page);
    else await answerOnce(page);
  }
  throw new Error(`the banner never asked ${asked}`);
}

/** The ids of the countries that glow, and of those that are dim. */
const pickStates = (page: Page): Promise<{ glow: string[]; dim: string[] }> =>
  page.evaluate(() => {
    const ids = (state: string) =>
      [...document.querySelectorAll<HTMLElement>(`.dm-marker[data-pick="${state}"]`)].map((m) => m.dataset["country"]!);
    return { glow: ids("glow"), dim: ids("dim") };
  });

/** The view the wrapper's CSS transform shows. */
async function scaleOf(page: Page): Promise<number> {
  const transform = await page.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform);
  return Number(/scale\(([\d.e-]+)\)/.exec(transform)?.[1]);
}

/** A tap on a dim country never answers: from the whole map, it opens the country's details box and leaves the map
 *  where it is (#772); Escape closes the box. */
async function expectDimTapIgnored(page: Page): Promise<void> {
  const map = page.getByTestId("map-area");
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  const { dim } = await pickStates(page);
  expect(dim.length).toBeGreaterThan(0);
  // A dim country whose middle is not under something else: a chip for a lasting effect, say, can be drawn over one,
  // and a tap there is the chip's (which countries it covers depends on the cards in force in that game).
  const open = await page.evaluate(
    (ids) =>
      ids.filter((id) => {
        const r = document.querySelector(`.dm-marker[data-country="${id}"]`)!.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return top?.closest(".dm-marker") != null;
      }),
    dim,
  );
  expect(open.length, "a dim country with nothing drawn over its middle").toBeGreaterThan(0);
  const question = await questionIdOf(page);
  const before = await scaleOf(page);
  const marker = map.locator(`.dm-marker[data-country="${open[0]}"]`);
  await tapMiddle(page, marker);
  const details = map.getByRole("dialog", { name: (await marker.getAttribute("title"))! });
  await expect(details).toBeVisible();
  expect(await scaleOf(page)).toBe(before);
  expect(await questionIdOf(page)).toBe(question);
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
}

test("a placing: tap a glowing country to place; a dim one or a drag never answers; 44 px at the moment it answers", async ({
  page,
}, testInfo) => {
  await startSixRegionGame(page);
  await playUntil(page, PLACING, (names) => names.find((n) => n === "Place influence"));
  // The banner asks in words, with a hint, and no country is a button there; the countries glow on the map.
  await expect(banner(page)).toContainText("Tap a glowing country on the map.");
  await expect(decisionButtons(page)).toHaveCount(0);
  const { glow, dim } = await pickStates(page);
  expect(glow.length).toBeGreaterThan(0);
  expect(dim.length).toBeGreaterThan(0);
  // Each glowing country is a button named after its choice and its numbers, by the country's name, never its id.
  const name = (await countryButtons(page).first().textContent()) ?? "";
  expect(name).toMatch(/^Place in [A-Z][^:]*: [A-Z][^,]*, LIO \d+, SAE \d+, stability \d+/);
  for (const id of glow) expect(await countryButtons(page).allTextContents()).not.toContain(`Place in ${id}:`);
  await shoot(page, testInfo, "placing");

  await expectDimTapIgnored(page);
  const question = await questionIdOf(page);

  // A drag that starts on a glowing country moves the map and never answers.
  const target = countryButtons(page).first();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 10, { steps: 6 });
  await page.mouse.up();
  await nextFrames(page);
  expect(await questionIdOf(page)).toBe(question);

  // A tap answers, on a target at least 44 px tall: a badge on the whole map first zooms into its region, and there
  // a tap picks it; a plaque picks at once.
  const marker = countryButtons(page).first().locator("xpath=..");
  const id = (await marker.getAttribute("data-country"))!;
  const countryName = (await marker.getAttribute("title"))!;
  expect(countryName).not.toBe(id);
  const { box: tapped, taken } = await tapCountry(page, countryButtons(page).first());
  expect(taken).toBe(true);
  expect(tapped.height).toBeGreaterThanOrEqual(43.5);
  // The log line (the ticker's and the drawer's) names the country, never by its id.
  await expect(page.getByTestId("log")).toContainText(`LIO placed 1 influence in ${countryName} for`);
  await expect(page.getByTestId("log")).not.toContainText(`placed 1 influence in ${id} for`);
  // The browser never scrolled the map area, though focus moved to the next placing's first glowing country while
  // the map was zoomed in: only the one CSS transform moves the map (Decision 6).
  if (PLACING.test(await bannerText(page))) await expect(countryButtons(page).first()).toBeFocused();
  const scrolled = await page
    .locator(".dm-view")
    .evaluate((el) => [el.scrollLeft, el.scrollTop, el.closest('[data-testid="map-area"]')!.scrollTop]);
  expect(scrolled).toEqual([0, 0, 0]);
  await shoot(page, testInfo, "placed");
});

test("in a placing, a glowing plaque picks at once, and a glowing badge on the whole map first zooms into its region (#772)", async ({
  page,
}) => {
  await startSixRegionGame(page);
  await playUntil(page, PLACING, (names) => names.find((n) => n === "Place influence"));
  await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);
  const glowing = countryButtons(page).first();
  const id = (await glowing.locator("xpath=..").getAttribute("data-country"))!;
  const question = await questionIdOf(page);
  const { form } = await mapForm(page);
  // The whole map shows plaques on the desktop and badges on the phone.
  expect(form).toBe((page.viewportSize()?.width ?? 0) < 1000 ? "badge" : "plaque");
  if (form === "badge") {
    await tapMiddle(page, glowing);
    await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
    expect(await questionIdOf(page)).toBe(question);
    await expect(page.locator(`.dm-marker[data-country="${id}"]`)).toBeInViewport();
  }
  const viewMoves = await watchViewMoves(page);
  await tapMiddle(page, page.locator(`.dm-marker[data-country="${id}"] .dm-pick`));
  expect(await answeredOrRefused(page, question)).toBe(true);
  // The picking tap moved nothing. The map may move afterwards, on its own, to the rival's reply (#885), at a time that
  // depends on the machine: only a move made while the question was still asked is the tap's.
  expect((await viewMoves()).whileAsked).toEqual([]);
});

/** Every glowing country names the draw an intervention there needs, whole, inside its box (owner, 24 Dec 2026). */
async function expectDrawsMarked(page: Page): Promise<void> {
  const glowing = page.locator('.dm-marker[data-pick="glow"]');
  const marks = await glowing.evaluateAll((markers) =>
    markers.map((marker) => {
      const plaque = marker.querySelector(".dm-plaque")!;
      const shown = plaque.getBoundingClientRect().width > 0;
      const mark = (shown ? plaque.querySelector(".dm-mark") : marker.querySelector(":scope > .dm-mark"))!;
      const [box, around] = [mark.getBoundingClientRect(), plaque.getBoundingClientRect()];
      const whole = !shown || (box.left >= around.left && box.right <= around.right && box.bottom <= around.bottom);
      return { says: mark.textContent, whole };
    }),
  );
  expect(marks.length).toBeGreaterThan(0);
  for (const { says, whole } of marks) {
    expect(says).toMatch(/^([1-9]\+|no)!?$/);
    expect(whole, says).toBe(true);
  }
}

/** Taps "Intervene", checks the glowing countries and their marks, and tries the first; whether the game took it. */
async function tryIntervention(page: Page, onceMarked: () => Promise<void>): Promise<boolean> {
  await expect(choiceButtons(page).getByText("Place influence", { exact: true })).toBeVisible();
  await expect(countryButtons(page)).toHaveCount(0);
  await choiceButtons(page).getByText("Intervene", { exact: true }).click();
  await expect(countryButtons(page).first()).toBeVisible();
  expect(await countryButtons(page).first().textContent()).toMatch(/^Intervene in [A-Z]/);
  await expectDrawsMarked(page);
  await onceMarked();
  await expectDimTapIgnored(page);
  const { taken } = await tapCountry(page, countryButtons(page).first());
  if (!taken) await playedTab(page).getByRole("button", { name: "Cancel", exact: true }).click();
  return taken;
}

test("an intervention and a realignment are each answered by tapping a glowing country, never a dim one", async ({
  page,
}, testInfo) => {
  await startSixRegionGame(page, INTERVENE_SEED);
  // The card in play's folded tab at its widest, whatever the fonts: a zoom must keep the glowing countries clear of it
  // (#775; CI's wider fonts once left the only target under it).
  await page.addStyleTag({
    content: ".game .game-played-tab .played-tab-name { width: min(400px, calc(50vw - 16px)); max-width: none; }",
  });
  // An action menu that offers an intervention, on the card in play beside the other actions (#775): its target
  // countries glow only once "Intervene" is tapped, which folds the card to its tab, with Cancel.
  await playUntil(page, MENU);
  let intervened = false;
  let intervenedShot = false;
  for (let turn = 0; turn < 12 && !intervened; turn++) {
    await playUntil(page, MENU);
    const intervene = choiceButtons(page).getByText("Intervene", { exact: true });
    if ((await intervene.isVisible()) && (await intervene.isEnabled())) {
      intervened = await tryIntervention(page, async () => {
        if (!intervenedShot) await shoot(page, testInfo, "intervening");
        intervenedShot = true;
      });
    } else {
      // No intervention offered yet: place, so the game goes on.
      await choiceButtons(page).getByText("Place influence", { exact: true }).click();
    }
  }
  expect(intervened).toBe(true);

  // A realignment: "Realign" in the menu, then its targets glow and "Stop realigning" stays in the banner.
  let realigned = false;
  for (let turn = 0; turn < 12 && !realigned; turn++) {
    await playUntil(page, MENU);
    const realign = choiceButtons(page).getByText("Realign", { exact: true });
    if (!(await realign.isVisible())) {
      await choiceButtons(page).getByText("Place influence", { exact: true }).click();
      continue;
    }
    await realign.click();
    await expect(banner(page)).toContainText(REALIGN);
    await expect(decisionButtons(page).getByText("Stop realigning", { exact: true })).toBeVisible();
    if ((await countryButtons(page).count()) === 0) {
      await decisionButtons(page).getByText("Stop realigning", { exact: true }).click();
      continue;
    }
    expect(await countryButtons(page).first().textContent()).toMatch(/^Realign in [A-Z]/);
    await expectDimTapIgnored(page);
    realigned = (await tapCountry(page, countryButtons(page).first())).taken;
  }
  expect(realigned).toBe(true);
});

test("keyboard: focus lands on a glowing country, the map moves to it, Tab moves along them and Enter picks", async ({
  page,
}) => {
  await startSixRegionGame(page);
  await playUntil(page, MENU);
  // Choose "Place influence" by keyboard, so the next decision's focus is the keyboard's.
  await choiceButtons(page).getByText("Place influence", { exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(banner(page)).toContainText(PLACING);
  const first = countryButtons(page).first();
  await expect(first).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(countryButtons(page).nth(1)).toBeFocused();
  // The focused country is wholly inside the map area: the map moved, without zooming, to show it.
  const area = (await page.locator(".dm-view").boundingBox())!;
  const at = (await countryButtons(page).nth(1).boundingBox())!;
  expect(at.x).toBeGreaterThanOrEqual(area.x - 0.5);
  expect(at.y).toBeGreaterThanOrEqual(area.y - 0.5);
  expect(at.x + at.width).toBeLessThanOrEqual(area.x + area.width + 0.5);
  expect(at.y + at.height).toBeLessThanOrEqual(area.y + area.height + 0.5);
  // Enter picks it at any zoom: a keyboard's click always answers.
  const question = await questionIdOf(page);
  await page.keyboard.press("Enter");
  expect(await answeredOrRefused(page, question)).toBe(true);
});

test("the List offers the same countries as buttons, by name, and still answers", async ({ page }) => {
  const map = await startSixRegionGame(page);
  await playUntil(page, PLACING, (names) => names.find((n) => n === "Place influence"));
  await map.getByRole("button", { name: "List", exact: true }).click();
  const picks = map.locator(".map-pick");
  expect(await picks.count()).toBeGreaterThan(0);
  expect(await picks.first().textContent()).toMatch(/^Place in [A-Z]/);
  const pick = (await picks.first().boundingBox())!;
  expect(pick.height).toBeGreaterThanOrEqual(44);
  expect(pick.width).toBeGreaterThanOrEqual(44);
  const question = await questionIdOf(page);
  await picks.first().click();
  expect(await answeredOrRefused(page, question)).toBe(true);
});

test("in the List, with the card in play folded to its tab, the last country scrolls clear of the tab (#824)", async ({
  page,
}) => {
  const map = await startSixRegionGame(page);
  await playUntil(page, PLACING, (names) => names.find((n) => n === "Place influence"));
  await map.getByRole("button", { name: "List", exact: true }).click();
  const tab = playedTab(page).locator(".played-tab-name");
  await expect(tab).toBeVisible();
  const last = page.locator(".game-map .map-region").last().locator("li").last();
  await page.locator(".game-map").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(last).toBeInViewport();
  const lastBox = (await last.boundingBox())!;
  const tabBox = (await tab.boundingBox())!;
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(tabBox.y + 0.5);
});
