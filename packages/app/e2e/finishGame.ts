// Plays games against the AI to their end, for the browser tests (not a test file: only *.e2e.ts files are
// tests). Moved here from vsAiReplay.e2e.ts when the map-first replay (#493) needed it too.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerOnce, decisionOrGameOver, gameOverLine, questionOf, walkToGameOverPanel } from "./answer.ts";
import { fixRandom, openOwnerGame } from "./start.ts";

/** Answers the player's decisions, one after another, until the game is over or `most` of them are answered. */
export async function answerToTheEnd(page: Page, most = 300): Promise<void> {
  const gameOver = gameOverLine(page);
  // Waits for the AI: either the player has a decision to answer or the game has ended.
  await decisionOrGameOver(page);
  if (most === 0 || (await gameOver.isVisible())) return;
  await answerOnce(page);
  await answerToTheEnd(page, most - 1);
}

/**
 * Plays a full game on the six-region map, as an owner, against the Easy AI as LIO to its end and returns the end
 * screen's "Game over: ..." line.
 */
export async function playToGameOver(page: Page): Promise<string> {
  await openOwnerGame(page, "Play against the AI", "Easy");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();

  await answerToTheEnd(page);
  const line = page.getByTestId("status-bar").getByText(/^Game over: /);
  await expect(line).toBeVisible();
  return line.innerText();
}

/** On the buyer's test page (e2e/buyer/): plays the free game against the Easy AI as LIO to its end and waits for the
 *  game over panel, where the Full Game offer sells the game (#685). */
export async function playBuyerFreeGameToPanel(page: Page): Promise<void> {
  await fixRandom(page, 668);
  await page.goto("/e2e/buyer/index.html");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await answerToTheEnd(page, 100);
  await expect(page.getByTestId("status-bar").getByText(/^Game over: /)).toBeVisible();
  await walkToGameOverPanel(page);
}
