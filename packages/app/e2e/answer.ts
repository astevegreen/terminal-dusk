// Shared answering for the Playwright smoke tests (not a test file: only *.e2e.ts files are tests). A decision's
// question and a refused answer read in the thin banner under the status strip (#770). Its choices are in three
// places (L6, #486): the buttons above the hand strip (yes/no, actions, Stop realigning, Pass), the glowing
// countries on the map (L7, #487: placings, realignments, interventions), for a card decision (play, opening
// pick, discard) on each card lifted from the hand strip, and after a play on the card in play (#775).
import { expect } from "@playwright/test";
import type { ElementHandle, Locator, Page } from "@playwright/test";
import { mapForm, tapMiddle } from "./mapTaps.ts";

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
const answerButtons = (card: Locator): Locator => card.locator("button:not(.card-close)");
/** The waiting decision's question in the thin banner (#770): shown once a decision waits for this screen. */
export const questionOf = (page: Page): Locator => page.getByTestId("prompt").locator(".decision-question");
/** The status line's "Your decision": a decision waits for this screen. */
export const yourDecision = (page: Page): Locator =>
  page.getByTestId("status-bar").getByText("Your decision", { exact: true });

/** The status strip's "Game over: ..." line. The thin banner and Details say it too, so it is read from the strip. */
export const gameOverLine = (page: Page): Locator => page.getByTestId("status-bar").getByText(/^Game over: /);

/** Waits until a tapped button is gone (its answer was taken) or a "Refused:" line shows; true when it is gone. */
export async function takenOrRefused(page: Page, tapped: ElementHandle): Promise<boolean> {
  const done = await page.waitForFunction(
    (button) =>
      !button.isConnected ||
      [...document.querySelectorAll('[data-testid="prompt"] output')].some((line) =>
        line.textContent?.startsWith("Refused:"),
      ),
    tapped,
  );
  await done.dispose();
  return !(await tapped.evaluate((button) => button.isConnected));
}

/**
 * Taps a choice's button and waits until its answer was taken (the decision it answered left the screen) or refused;
 * true when taken. The tap returns before the redraw, so the screen is read again only after this.
 */
export async function tapAnswer(page: Page, choice: Locator): Promise<boolean> {
  const button = await choice.elementHandle();
  if (!button) return false;
  await button.click();
  return takenOrRefused(page, button);
}

/** Taps `buttons` in order, skipping greyed-out ones (the tutorial's coach greys a choice it refuses, #701), until one
 *  is not refused; true when an answer was taken. */
async function tapUntilTaken(page: Page, buttons: Locator): Promise<boolean> {
  const count = await buttons.count();
  for (let i = 0; i < count; i++) {
    const button = await buttons.nth(i).elementHandle();
    if (!button) return true;
    if (await button.isDisabled()) continue;
    // The tap clears any old "Refused:" line; a taken answer replaces the button.
    await button.click();
    if (await takenOrRefused(page, button)) return true;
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

/** Waits until the decision asked as `question` is gone (its answer was taken) or a "Refused:" line shows. */
export async function answeredOrRefused(page: Page, question: string | null): Promise<boolean> {
  const done = await page.waitForFunction((was) => {
    const now = document.querySelector('[data-testid="prompt"] .decision-question > span[id]')?.id ?? null;
    if (now !== was) return "taken";
    const refused = [...document.querySelectorAll('[data-testid="prompt"] output')].some((line) =>
      line.textContent?.startsWith("Refused:"),
    );
    return refused ? "refused" : false;
  }, question);
  const result = await done.jsonValue();
  await done.dispose();
  return result === "taken";
}

/** Whether a tap at the middle of `button` reaches it, rather than something drawn over it (the game menu, say). A
 *  neighbouring country's tap target there counts as reaching it: the app sends the tap to the nearer centre (#772). */
const reachable = (button: Locator): Promise<boolean> =>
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
  const area = await page.getByTestId("map-area").locator(".dm-view").boundingBox();
  if (area === null) throw new Error("no drawn map");
  const box = await button.boundingBox();
  if (box === null || !within(box, area) || !(await reachable(button))) await wholeMap(page, button);
  const { form, whole } = await mapForm(page);
  if (form === "badge" && whole) {
    const question = await questionIdOf(page);
    await tapMiddle(page, button);
    await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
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
 * Answers a card decision (play, opening pick, discard) from the hand strip: lifts each card in turn and taps its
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
    const pick = names.find((n) => n.startsWith("Spend")) ?? names[0];
    if (pick === undefined || !(await tapAnswer(page, buttons.getByText(pick, { exact: true })))) continue;
    await expect(liftedCard(page)).toHaveCount(0);
    return;
  }
  throw new Error("no card in the strip offers a choice that is taken");
}

/** Closes the opening picks panel (#779) as a player does, with its Continue button (which leaves the card in play
 *  open): the panel sits over the map and the hand once both picks are revealed, and a tap under it is caught by it.
 *  Does nothing when it is not showing, which is also so once the panel clears itself at the next decision. */
export async function closeOpeningPanel(page: Page): Promise<void> {
  const panel = page.getByTestId("opening-panel");
  if (!(await panel.isVisible())) return;
  await panel.getByRole("button", { name: "Continue" }).click();
  await expect(panel).toBeHidden();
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

/**
 * What holds the newer frames of a game until it is closed: an era's scoring card or total panel (#777) and the panel
 * of a hand shown to the player (#886).
 */
export const scoringWalk = (page: Page): Locator =>
  page.getByTestId("scoring-card").or(page.getByTestId("scoring-total")).or(page.getByTestId("reveal-panel"));

/** Closes the panel of a hand shown to the player (#886) with its Close button, when it shows. */
export async function closeReveal(page: Page): Promise<void> {
  const close = page.getByTestId("reveal-close");
  if (await close.isVisible()) await close.click();
}

/**
 * Closes what holds the move when something does: a shown hand's panel with its Close button, an era's scoring walk
 * with Escape (it skips to its total and then closes it).
 */
export async function endScoringWalk(page: Page): Promise<void> {
  if (!(await scoringWalk(page).isVisible())) return;
  if (await page.getByTestId("reveal-close").isVisible()) await closeReveal(page);
  else await page.keyboard.press("Escape");
  await endScoringWalk(page);
}

/**
 * Waits until `next` shows, closing on the way each thing that holds the move back, as a player does: a shown hand's
 * panel (#886) and an era's scoring walk (owner, 2 Dec, #785). One can follow another (a hand shown, then an era
 * scored), so it closes them, one step after another as endScoringWalk does, until `next` is on screen.
 */
async function pastHolds(page: Page, next: Locator): Promise<void> {
  await next.or(scoringWalk(page)).first().waitFor();
  await endScoringWalk(page);
  if (!(await next.first().isVisible())) await pastHolds(page, next);
}

/** Waits until a decision waits for this screen or the game is over (pastHolds). */
export async function decisionOrGameOver(page: Page): Promise<void> {
  await pastHolds(page, yourDecision(page).or(gameOverLine(page)));
}

/**
 * Waits until a decision waits for this screen (pastHolds). A game whose seed is not fixed may show a hand or score an
 * era on the way, so a loop that answers one waits with this, never with `yourDecision` alone, which times out behind
 * either.
 */
export async function nextDecision(page: Page): Promise<void> {
  await pastHolds(page, yourDecision(page));
  // The opening picks hide the card in play while they show (#1091): a player presses Continue to see it.
  await closeOpeningPanel(page);
}

/**
 * After the "Game over: ..." line shows: waits for the last era's scoring walk (or the panel, when there was none) and
 * closes the walk the way a player does, so the game over panel (#779) is the next thing on screen.
 */
export async function walkToGameOverPanel(page: Page): Promise<void> {
  await scoringWalk(page)
    .or(page.getByRole("dialog", { name: "Game over" }))
    .first()
    .waitFor();
  await endScoringWalk(page);
}
