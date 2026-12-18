import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  answeredOrRefused,
  choiceButtons,
  countryButtons,
  decisionOrGameOver,
  gameOverLine,
  liftedCard,
  questionIdOf,
  questionOf,
  scoringWalk,
  stripChips,
  takenOrRefused,
  yourDecision,
} from "./answer.ts";
import { focusDrops, focusFaults, watchFocus } from "./focusWatch.ts";
import { menuBody } from "./menu.ts";
import { OWNER_PAGE, fixRandom } from "./start.ts";

/**
 * Presses Tab until the focused element is the button named `name` (its label, or its whole text). No clicks. With
 * `within`, it stops early, returning false, once that part of the screen has gone (a panel that clears itself).
 */
async function tabTo(page: Page, name: string, within?: Locator): Promise<boolean> {
  for (let i = 0; i < 60; i++) {
    if (within !== undefined && !(await within.isVisible())) return false;
    const text = await page.evaluate(() =>
      document.activeElement?.tagName === "BUTTON"
        ? (document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent)
        : null,
    );
    if (text === name) return true;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached the "${name}" button`);
}

/**
 * Presses Enter on the focused choice, then Tab to the next one while each is refused. Focus starts on the first
 * of `choices`; a refused answer leaves focus on the pressed button. True when an answer was taken.
 */
async function enterUntilTaken(page: Page, choices: Locator): Promise<boolean> {
  await expect(choices.first()).toBeFocused();
  const count = await choices.count();
  for (let i = 0; i < count; i++) {
    const pressed = await page.evaluateHandle(() => document.activeElement as HTMLElement);
    // The card in play's "Intervene" answers nothing by itself (#775): it lights the countries, so pass it.
    if ((await pressed.evaluate((button) => button.textContent)) === "Intervene") {
      await page.keyboard.press("Tab");
      continue;
    }
    const question = await questionIdOf(page);
    await page.keyboard.press("Enter");
    if (await takenOrRefused(page, pressed, question)) return true;
    expect(await pressed.evaluate((button) => button === document.activeElement)).toBe(true);
    await page.keyboard.press("Tab");
  }
  return false;
}

/**
 * The same along the map's glowing countries (L7, #487). A country can stay pickable after its tap is taken, so the
 * next question, not the button, says whether the answer was taken.
 */
async function pickCountryByKeyboard(page: Page): Promise<boolean> {
  await expect(countryButtons(page).first()).toBeFocused();
  const count = await countryButtons(page).count();
  for (let i = 0; i < count; i++) {
    const question = await questionIdOf(page);
    await page.keyboard.press("Enter");
    if (await answeredOrRefused(page, question)) return true;
    await page.keyboard.press("Tab");
  }
  return false;
}

/** Where focus is: on a choice of the waiting decision (a button, a glowing country, a chip in the strip), or not. */
const focusedChoice = (): "chip" | "country" | "choice" | false => {
  const at = document.activeElement;
  if (at?.classList.contains("strip-chip")) return "chip";
  if (at?.tagName !== "BUTTON") return false;
  if (at.closest(".dm-marker") !== null) return "country";
  return at.closest('[data-testid="decision"], [data-testid="played-card"]') !== null ? "choice" : false;
};

/** Presses Tab until focus is on a choice of the waiting decision, as a keyboard player does when it is elsewhere. */
async function tabToChoice(page: Page): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(focusedChoice)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never reached a choice");
}

/**
 * Answers the waiting decision with the keyboard only. A new decision puts focus on its first choice: a button in
 * the decision's region or on the card in play (#775); a glowing country on the map, for a decision that has no button; or, for a card decision
 * (L6, #486), a chip in the hand strip. Along the strip: Enter lifts
 * the card and moves focus onto its choices, Escape drops it and puts focus back on its chip, and the arrow keys
 * move to the next card.
 */
async function answerByKeyboard(page: Page): Promise<void> {
  // The lead cards panel hides the card in play (#1091): a keyboard player presses its Continue first. The panel
  // clears itself at the next decision, which can come while the test still tabs towards Continue (#1213's e2e (4)):
  // then a Tab may already have taken focus past the new decision's first choice, so the player tabs back to a choice.
  const picks = page.getByTestId("opening-panel");
  if (await picks.isVisible()) {
    if (await tabTo(page, "Continue", picks)) {
      await page.keyboard.press("Enter");
      await expect(picks).toBeHidden();
    } else {
      await yourDecision(page).waitFor();
      await tabToChoice(page);
    }
  }
  // Focus moves once the new decision is on screen: wait for it to land on a choice or a chip.
  const landed = await page.waitForFunction(focusedChoice);
  const on = await landed.jsonValue();
  await landed.dispose();
  if (on === "country") {
    expect(await pickCountryByKeyboard(page)).toBe(true);
    return;
  }
  if (on === "choice") {
    expect(await enterUntilTaken(page, choiceButtons(page))).toBe(true);
    return;
  }
  const chips = stripChips(page);
  await page.keyboard.press("Home");
  const count = await chips.count();
  for (let i = 0; i < count; i++) {
    await expect(chips.nth(i)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(liftedCard(page)).toHaveCount(1);
    const choices = liftedCard(page).getByRole("button");
    if ((await choices.count()) > 0 && (await enterUntilTaken(page, choices))) return;
    await page.keyboard.press("Escape");
    await expect(liftedCard(page)).toHaveCount(0);
    await expect(chips.nth(i)).toBeFocused();
    await page.keyboard.press("ArrowRight");
  }
  throw new Error("every card's choices were refused");
}

/** From the owner's home menu to the game's first question, by keyboard; the side picker opens with focus on its
 *  first side (#1041). */
async function startByKeyboard(page: Page): Promise<void> {
  // The owner's page, so the game played to its end is the full one (#686).
  await page.goto(OWNER_PAGE);
  // Until the check of what the player owns is read, the entry carries a free player's Full Game tag (#913).
  await expect(page.locator(".home-tag")).toHaveCount(0);
  await tabTo(page, "Play against the AI");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^First deck, the base game: 10 turns/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Play as LIO" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(questionOf(page)).toBeVisible();
}

/** What the Fast game held its moves for, as the keyboard player got past them. */
type Held = { hands: number; crises: number };

/**
 * Waits until `next` shows, as a keyboard player gets past what holds the move: Enter on the escalation crisis banner
 * and on the walk's button (Next region, Show the total, Continue), each focused when it shows, and Tab to a shown
 * hand's Close, then Enter. Counts the hands and crises into `held`.
 */
async function pastHoldsByKeyboard(page: Page, next: Locator, held: Held): Promise<void> {
  const crisis = page.getByTestId("crisis-banner");
  const hold = scoringWalk(page).or(crisis);
  for (let i = 0; i < 100; i++) {
    await next.or(hold).first().waitFor();
    if (!(await hold.first().isVisible())) return;
    const before = await hold.first().textContent();
    if (await crisis.isVisible()) {
      await expect(crisis).toBeFocused();
      held.crises++;
    } else if (await page.getByTestId("reveal-close").isVisible()) {
      await tabTo(page, "Close");
      held.hands++;
    } else await expect(scoringWalk(page).getByRole("button").first()).toBeFocused();
    await page.keyboard.press("Enter");
    // The hold takes the step: the walk's next region or total, or what came after it.
    await expect
      .poll(async () => (await hold.count()) === 0 || (await hold.first().textContent()) !== before)
      .toBe(true);
  }
  throw new Error("the holds never ended");
}

/** A seed whose Fast game, answered as below, shows the player the rival's hand (fixRandom; 1 did until the opening
 *  before turn 1, #1073, and 8 until the AI's opening varied, #1104). */
const SHOWS_A_HAND_SEED = 10;

test("keyboard only at Fast moves: walk, shown hands and every move keep focus off the page to Game over", async ({
  page,
}) => {
  // Every move plays, beat by beat, so this game takes about a minute and a half where the Instant one takes seconds.
  test.setTimeout(300_000);
  await fixRandom(page, SHOWS_A_HAND_SEED);
  await page.addInitScript(() => localStorage.setItem("move.speed", "fast"));
  await watchFocus(page);
  await startByKeyboard(page);
  const gameOver = gameOverLine(page);
  const held: Held = { hands: 0, crises: 0 };
  for (let step = 0; step < 300; step++) {
    await pastHoldsByKeyboard(page, yourDecision(page).or(gameOver), held);
    if (await gameOver.isVisible()) break;
    await answerByKeyboard(page);
  }
  // The seed still shows a hand, so the reveal's Close was pressed by keyboard (a change to the cards or the AI may
  // need another seed).
  expect(held.hands).toBeGreaterThan(0);
  await expect(gameOver).toBeVisible();
  expect(await focusDrops(page)).toEqual([]);
  // The crisis banner, shown hands and the scoring walk's buttons showed a focus ring and had a name (B59).
  expect(await focusFaults(page)).toEqual([]);
});

test("keyboard only: start a game against the AI, play it to Game over, then watch and close the replay", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await watchFocus(page);
  await startByKeyboard(page);

  const gameOver = gameOverLine(page);
  for (let step = 0; step < 300; step++) {
    // Waits for the AI: either the human has a decision to answer or the game has ended. An era's scoring walk (#777)
    // sits over the screen first and moves focus onto its own button, so it is closed with Escape (as a player
    // would): the decision, or the game's end, shows only after it (#785).
    await decisionOrGameOver(page);
    if (await gameOver.isVisible()) break;
    await answerByKeyboard(page);
  }
  await expect(gameOver).toBeVisible();
  // Focus was never left on the page for half a second, so the next Tab never started again from the top (#1041).
  expect(await focusDrops(page)).toEqual([]);
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);

  // Watch replay, the replay's Close and New game are in the strip's menu (#770).
  await tabTo(page, "Menu");
  await page.keyboard.press("Enter");
  await tabTo(page, "Watch replay");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Move 1 of \d+$/)).toBeVisible();
  await tabTo(page, "Menu");
  await page.keyboard.press("Enter");
  await tabTo(page, "Close");
  await page.keyboard.press("Space");
  await expect(gameOver).toBeVisible();
  await tabTo(page, "Menu");
  await page.keyboard.press("Enter");
  await expect(menuBody(page).getByRole("button", { name: "New game" })).toBeVisible();
  // Every control the keyboard reached, replay included, showed a focus ring and had a name (B59).
  expect(await focusFaults(page)).toEqual([]);
});

test("keyboard only: focus has a place while the game starts, with the CPU slowed 4x (B21)", async ({ page }) => {
  await watchFocus(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await startByKeyboard(page);
  expect(await focusDrops(page)).toEqual([]);
  expect(await focusFaults(page)).toEqual([]);
});
