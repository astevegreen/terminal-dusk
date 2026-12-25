// Shared waits for the Playwright smoke tests (not a test file: only *.e2e.ts files are tests): what holds a game's
// next move back until a player closes it (a shown hand, an era's scoring walk, an era's event, the lead cards panel), and the waits
// for the next decision or the game's end past them. answer.ts re-exports all of it.
import { errors, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** The status line's "Your decision": a decision waits for this screen. */
export const yourDecision = (page: Page): Locator =>
  page.getByTestId("status-bar").getByText("Your decision", { exact: true });

/** The status strip's "Game over: ..." line. The thin banner and Details say it too, so it is read from the strip. */
export const gameOverLine = (page: Page): Locator => page.getByTestId("status-bar").getByText(/^Game over: /);

/** Closes the lead cards panel (#779) as a player does, with its Continue button (which leaves the card in play
 *  open): the panel sits over the map and the hand once both picks are revealed, and a tap under it is caught by it.
 *  Does nothing when it is not showing, which is also so once the panel clears itself at the next decision. That can
 *  fall between the check and the click, so the click gives up after a while, which counts only if the panel stays. */
export async function closeOpeningPanel(page: Page): Promise<void> {
  const panel = page.getByTestId("opening-panel");
  if (!(await panel.isVisible())) return;
  try {
    await panel.getByRole("button", { name: "Continue" }).click({ timeout: 5_000 });
  } catch (error) {
    if (!(error instanceof errors.TimeoutError) || (await panel.isVisible())) throw error;
  }
  await expect(panel).toBeHidden();
}

/**
 * What holds the newer frames of a game until it is closed: an era's scoring card or total panel (#777), the panel of
 * the event that opens the next era (#1106) and the panel of a hand shown to the player (#886).
 */
export const scoringWalk = (page: Page): Locator =>
  page
    .getByTestId("scoring-card")
    .or(page.getByTestId("scoring-total"))
    .or(page.getByTestId("era-event"))
    .or(page.getByTestId("reveal-panel"));

/** Closes the panel of a hand shown to the player (#886) with its Close button, when it shows. */
export async function closeReveal(page: Page): Promise<void> {
  const close = page.getByTestId("reveal-close");
  if (await close.isVisible()) await close.click();
}

/**
 * Closes what holds the move when something does: a shown hand's panel with its Close button, an era's scoring walk
 * with Escape (it skips to its total and then closes it), and an era's event with Escape too.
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
  // The lead cards hide the card in play while they show (#1091): a player presses Continue to see it.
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
