import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { decisionOrGameOver, gameOverLine, questionOf, scoringWalk, yourDecision } from "./answer.ts";
import { focusDrops, focusFaults, watchFocus } from "./focusWatch.ts";
import { test as frozenTest } from "./frozenDeck.ts";
import { answerByKeyboard, tabTo } from "./keyboardAnswer.ts";
import { menuBody } from "./menu.ts";
import { OWNER_PAGE, fixRandom } from "./start.ts";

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

frozenTest(
  "keyboard only at Fast moves: walk, shown hands and every move keep focus off the page to Game over",
  async ({ page }) => {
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
    // The seed still shows a hand, so the reveal's Close was pressed by keyboard (the frozen deck: a change to the AI or
    // the engine may need another seed).
    expect(held.hands).toBeGreaterThan(0);
    await expect(gameOver).toBeVisible();
    expect(await focusDrops(page)).toEqual([]);
    // The crisis banner, shown hands and the scoring walk's buttons showed a focus ring and had a name (B59).
    expect(await focusFaults(page)).toEqual([]);
  },
);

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
