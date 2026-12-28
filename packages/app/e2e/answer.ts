// Shared answering for the Playwright smoke tests (not a test file: only *.e2e.ts files are tests). A decision's
// question and a refused answer read in the thin banner under the status strip (#770). Its choices are in three
// places (L6, #486): the buttons above the hand strip (yes/no, actions, Stop realigning, Pass), the glowing
// countries on the map (L7, #487: placings, realignments, interventions), for a card decision (play, opening
// pick, discard) on each card lifted from the hand strip, and after a play on the card in play (#775).
import { expect } from "@playwright/test";
import type { ElementHandle, Locator, Page } from "@playwright/test";
import { closeOpeningPanel, endScoringWalk } from "./holds.ts";
import { mapForm, steadyMap, tapMiddle } from "./mapTaps.ts";

// What holds the next move back, and the waits past it, live in holds.ts; the tests import them from here too.
export {
  closeOpeningPanel,
  closeReveal,
  decisionOrGameOver,
  endScoringWalk,
  gameOverLine,
  nextDecision,
  scoringWalk,
  walkToGameOverPanel,
  yourDecision,
} from "./holds.ts";

/** The buttons above the hand strip, for the answers that are neither cards nor countries (not the button that opens the card that asks, #776). */
export const decisionButtons = (page: Page): Locator =>
  page.getByTestId("decision").locator("button:not(.asking-card)");
/** The glowing countries' buttons on the drawn map (L7, #487), one per country the decision lets you pick. */
export const countryButtons = (page: Page): Locator => page.getByTestId("map-area").locator(".dm-marker .dm-pick");
/** The hand strip's chips, one per card in the hand (the strip's toolbar holds the piles' buttons after them). */
export const stripChips = (page: Page): Locator => page.getByTestId("hand").getByRole("toolbar").locator(".strip-chip");
/** The hand strip's Discard or Removed button (#774). */
export const pileButton = (page: Page, pile: "discard" | "removed"): Locator =>
  page.getByTestId("hand").locator(`.strip-pile[data-pile="${pile}"]`);
/** A pile's sheet, shown or not. */
export const pileSheet = (page: Page, pile: "discard" | "removed"): Locator =>
  page.locator(`.game-pile-sheet[data-pile="${pile}"]`);
/** The card lifted from the hand strip or a pile's sheet, when one is lifted (not the card in play). */
export const liftedCard = (page: Page): Locator => page.locator(".game-lifted:not(.game-played):visible");
/** The card in play, open with the decision after its play (#775): Event first or Points first, then the actions. */
export const playedCard = (page: Page): Locator => page.locator('[data-testid="played-card"]:visible');
/** The card in play folded to a tab above the hand strip (#775): its name, and Cancel after "Intervene". */
export const playedTab = (page: Page): Locator => page.getByTestId("played-tab");
/** The buttons that answer neither with a card nor a country: above the hand strip, or on the card in play while
 *  it is open (#775: Event first or Points first, and the actions). */
export const choiceButtons = (page: Page): Locator => decisionButtons(page).or(playedCard(page).getByRole("button"));
/** A lifted card's buttons that answer a decision: not its Close, which only drops the card (#775). */
export const answerButtons = (card: Locator): Locator => card.locator("button:not(.card-close)");
/** The waiting decision's question in the thin banner (#770): shown once a decision waits for this screen. */
export const questionOf = (page: Page): Locator => page.getByTestId("prompt").locator(".decision-question");

/**
 * The thin banner's line for a refused answer (thinBanner.tsx): "Refused: …" for a move the rules refuse, or a
 * failure in its own words with no prefix (a lost connection, the lesson's "asks for a different answer",
 * refusalText.ts FAILURE_TEXT). The helpers stop on either.
 */
export const REFUSAL_LINE = '[data-testid="prompt"] output[role="alert"]';

/**
 * Waits until a tapped button is gone or the decision it answered (`question`, its id in the thin banner, read before
 * the tap) has left the banner, either meaning its answer was taken, or until a refusal line shows; true when taken.
 * The question counts too because the next decision can be drawn the same way, a Yes/No after a Yes/No, so React
 * keeps the very button for it.
 */
export async function takenOrRefused(page: Page, tapped: ElementHandle, question?: string | null): Promise<boolean> {
  const done = await page.waitForFunction(
    ([button, refusal, watch, was]) => {
      const now = document.querySelector('[data-testid="prompt"] .decision-question > span[id]')?.id ?? null;
      if (!button.isConnected || (watch && now !== was)) return "taken";
      const refused = [...document.querySelectorAll(refusal)].some((line) => (line.textContent ?? "").trim() !== "");
      return refused ? "refused" : false;
    },
    [tapped, REFUSAL_LINE, question !== undefined, question ?? null] as const,
  );
  const result = await done.jsonValue();
  await done.dispose();
  return result === "taken";
}

/**
 * Taps a choice's button and waits until its answer was taken (the decision it answered left the screen) or refused;
 * true when taken. The tap returns before the redraw, so the screen is read again only after this.
 */
export async function tapAnswer(page: Page, choice: Locator): Promise<boolean> {
  const button = await choice.elementHandle();
  if (!button) return false;
  const question = await questionIdOf(page);
  await button.click();
  return takenOrRefused(page, button, question);
}

/** Taps `buttons` in order, skipping greyed-out ones (the tutorial's coach greys a choice it refuses, #701), until one
 *  is not refused; true when an answer was taken. */
async function tapUntilTaken(page: Page, buttons: Locator): Promise<boolean> {
  const count = await buttons.count();
  for (let i = 0; i < count; i++) {
    const button = await buttons.nth(i).elementHandle();
    if (!button) return true;
    if (await button.isDisabled()) continue;
    // The tap clears any old refusal line; a taken answer replaces the button or the question.
    const question = await questionIdOf(page);
    await button.click();
    if (await takenOrRefused(page, button, question)) return true;
  }
  return false;
}

type Box = { x: number; y: number; width: number; height: number };
const within = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

/** The waiting decision's question id in the thin banner, which changes once its answer is taken. */
export const questionIdOf = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector('[data-testid="prompt"] .decision-question > span[id]')?.id ?? null);

/** Waits until the decision asked as `question` is gone (its answer was taken) or a refusal line shows. */
export async function answeredOrRefused(page: Page, question: string | null): Promise<boolean> {
  const done = await page.waitForFunction(
    ([was, refusal]) => {
      const now = document.querySelector('[data-testid="prompt"] .decision-question > span[id]')?.id ?? null;
      if (now !== was) return "taken";
      const refused = [...document.querySelectorAll(refusal)].some((line) => (line.textContent ?? "").trim() !== "");
      return refused ? "refused" : false;
    },
    [question, REFUSAL_LINE] as const,
  );
  const result = await done.jsonValue();
  await done.dispose();
  return result === "taken";
}

/** Whether a tap at the middle of `button` reaches it, rather than something drawn over it (the game menu, say). A
 *  neighbouring country's tap target there counts as reaching it: the app sends the tap to the nearer centre (#772). */
export const reachable = (button: Locator): Promise<boolean> =>
  button.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return top !== null && (el.contains(top) || top.closest(".dm-marker") !== null);
  });

/** Waits until `button` has stopped moving: the map glides to a new view. */
async function settled(button: Locator): Promise<void> {
  let last = "";
  await expect
    .poll(async () => {
      const now = JSON.stringify(await button.boundingBox());
      const still = now === last;
      last = now;
      return still;
    })
    .toBe(true);
}

/**
 * After a tap on a badge on the whole map: waits up to `ZOOM_MS` until the map has zoomed in or the question asked
 * as `question` has moved on (the tap picked). False when neither came, the map still whole under the same question:
 * the country was picked at once and refused.
 */
const ZOOM_MS = 5000;
async function zoomedOrMovedOn(page: Page, question: string | null): Promise<boolean> {
  let handle;
  try {
    handle = await page.waitForFunction(
      (was) => {
        const world = document.querySelector<HTMLElement>('[data-testid="map-area"] .dm-world');
        const now = document.querySelector('[data-testid="prompt"] .decision-question > span[id]')?.id ?? null;
        return world?.dataset["whole"] !== "true" || now !== was;
      },
      question,
      { timeout: ZOOM_MS },
    );
  } catch {
    return false;
  }
  await handle.dispose();
  return true;
}

/** Shows the whole map and waits until `button` has stopped moving. */
async function wholeMap(page: Page, button: Locator): Promise<void> {
  await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
  await settled(button);
}

/**
 * Taps a glowing country as a player would (L7, #487; #772): from the whole map when it is off the map area or covered
 * there (a panned map can slide a country under the game menu or the coach); then, when the whole map shows badges,
 * once to zoom into its region, which answers nothing; then once more to pick it. Returns the button's box at the
 * moment it answered and whether the answer was taken; not taken, and not tapped, when the zoom left it covered.
 */
export async function tapCountry(page: Page, button: Locator): Promise<{ box: Box; taken: boolean }> {
  await steadyMap(page);
  const area = await page.getByTestId("map-area").locator(".dm-view").boundingBox();
  if (area === null) throw new Error("no drawn map");
  const box = await button.boundingBox();
  if (box === null || !within(box, area) || !(await reachable(button))) await wholeMap(page, button);
  const { form, whole } = await mapForm(page);
  if (form === "badge" && whole) {
    const question = await questionIdOf(page);
    const before = (await button.boundingBox())!;
    await tapMiddle(page, button);
    // The tap zooms into the country's region. Where the region's countries frame no closer than the whole map, it
    // picks the country at once instead, as zoomed in (mapTaps.ts `resolveTap`, #772): the map stays whole and the
    // question moves on, or the pick is refused and the question stays (vsAi.e2e.ts's 2025-2027 game on the phone).
    // A refusal line can be left from an earlier country's tap, which a zooming tap does not clear, so a refusal is
    // read only as the map staying whole under the same question.
    if (!(await zoomedOrMovedOn(page, question))) {
      // A tap the app dropped, with no refusal line at all, still fails here.
      await expect(page.locator(REFUSAL_LINE), "a tap that neither zoomed nor answered was refused").not.toHaveCount(0);
      return { box: before, taken: false };
    }
    if ((await questionIdOf(page)) !== question) return { box: before, taken: true };
    // The zooming tap answered nothing.
    expect(await questionIdOf(page)).toBe(question);
    await settled(button);
    // Zooming can bring the country under the tutorial's coach panel, which lies over part of the map (#642, #781).
    if (!(await reachable(button))) return { box: (await button.boundingBox())!, taken: false };
  }
  const at = await button.boundingBox();
  if (at === null) throw new Error("the glowing country has no box");
  const question = await questionIdOf(page);
  await tapMiddle(page, button);
  return { box: at, taken: await answeredOrRefused(page, question) };
}

/** Taps each glowing country in turn until one is not refused; true when an answer was taken. A country something
 *  is still drawn over, even on the whole map, is passed over. */
async function tapCountriesUntilTaken(page: Page): Promise<boolean> {
  const count = await countryButtons(page).count();
  for (let i = 0; i < count; i++) {
    const button = countryButtons(page).nth(i);
    if (!(await reachable(button))) {
      await wholeMap(page, button);
      if (!(await reachable(button))) continue;
    }
    if ((await tapCountry(page, button)).taken) return true;
  }
  return false;
}

/** Taps `buttons` in order, skipping greyed-out ones, until the waiting decision changes; true when one was taken.
 *  For the card in play, whose buttons stay as the next decision's come (#775). */
async function tapUntilAnswered(page: Page, buttons: Locator): Promise<boolean> {
  const count = await buttons.count();
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i);
    if (await button.isDisabled()) continue;
    const question = await questionIdOf(page);
    await button.click();
    if (await answeredOrRefused(page, question)) return true;
  }
  return false;
}

/** Answers from the card in play when it is open (#775): its buttons in order, then "Intervene" and a country,
 *  with Cancel when none is taken. True when an answer was taken. */
async function answerOnPlayed(page: Page): Promise<boolean> {
  const card = playedCard(page);
  if ((await card.count()) === 0) return false;
  if (await tapUntilAnswered(page, card.locator("button").filter({ hasNotText: /^Intervene$/ }))) return true;
  const intervene = card.getByRole("button", { name: "Intervene", exact: true });
  if ((await intervene.count()) === 0 || (await intervene.isDisabled())) return false;
  await intervene.click();
  if (await tapCountriesUntilTaken(page)) return true;
  await playedTab(page).getByRole("button", { name: "Cancel", exact: true }).click();
  return false;
}

/** Opens the card in play from its tab, when something else folded it (a panel, a lifted card); true when it opened.
 *  Not while "Intervene" waits for a country, when the tab's Cancel would be the only way back. */
async function reopenPlayed(page: Page): Promise<boolean> {
  const tab = playedTab(page);
  if ((await tab.count()) === 0 || (await tab.getByRole("button", { name: "Cancel", exact: true }).count()) > 0)
    return false;
  await tab.locator(".played-tab-name").click();
  return (await playedCard(page).count()) > 0;
}

/**
 * Answers a card decision (play, lead card, discard) from the hand strip: lifts each card in turn and taps its
 * button that plays it for its points, or its first button, until one is taken; then the card has left the hand, so
 * nothing is lifted.
 */
export async function playFromStrip(page: Page): Promise<void> {
  const chips = stripChips(page);
  const count = await chips.count();
  for (let i = 0; i < count; i++) {
    const chip = chips.nth(i);
    if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
    const buttons = answerButtons(liftedCard(page));
    const names = await buttons.allTextContents();
    const pick = names.find((n) => n.startsWith("Play for")) ?? names[0];
    if (pick === undefined || !(await tapAnswer(page, buttons.getByText(pick, { exact: true })))) continue;
    await expect(liftedCard(page)).toHaveCount(0);
    return;
  }
  throw new Error("no card in the strip offers a choice that is taken");
}

/**
 * Answers a decision that names no country by heading for a placing: "Place influence", else a play for its points,
 * else the first choice, above the hand or on the card in play. "Intervene" answers nothing by itself (#775): it only
 * lights the countries, so it is never picked. With no choice there, plays a card from the strip.
 */
export async function answerTowardPlacing(page: Page): Promise<void> {
  await closeOpeningPanel(page);
  const names = (await choiceButtons(page).allTextContents()).filter((n) => n !== "Intervene");
  if (names.length === 0) return playFromStrip(page);
  const pick =
    names.find((n) => n === "Place influence") ??
    names.find((n) => /: (points|influence|operations)/i.test(n)) ??
    names[0]!;
  await tapAnswer(page, choiceButtons(page).getByText(pick, { exact: true }));
}

/**
 * Answers the waiting decision with taps (the games offer some refused moves): the buttons above the hand in
 * order, then the card in play's when it is open, then the glowing countries on the map, then the card in play's
 * again after opening it from its tab, then each card in the strip, lifted in turn, with its buttons in order.
 */
export async function answerOnce(page: Page): Promise<void> {
  await endScoringWalk(page);
  await closeOpeningPanel(page);
  if (await tapUntilTaken(page, decisionButtons(page))) return;
  if (await answerOnPlayed(page)) return;
  if (await tapCountriesUntilTaken(page)) return;
  if ((await reopenPlayed(page)) && (await answerOnPlayed(page))) return;
  const chips = stripChips(page);
  const count = await chips.count();
  for (let i = 0; i < count; i++) {
    const chip = chips.nth(i);
    if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
    if (await tapUntilTaken(page, answerButtons(liftedCard(page)))) return;
  }
  throw new Error("every choice was refused");
}
