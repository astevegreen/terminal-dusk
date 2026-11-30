// Plays "Play against the AI" to its end, for the replay tests (not a test file: only *.e2e.ts files are
// tests). Moved here from vsAiReplay.e2e.ts when the map-first replay (#493) needed it too.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerOnce, yourDecision } from "./answer.ts";
import { openOwnerGame } from "./start.ts";

/**
 * Plays a full game on the six-region map, as an owner, against the Easy AI as LIO to its end and returns the end
 * screen's "Game over: ..." line.
 */
export async function playToGameOver(page: Page): Promise<string> {
  await openOwnerGame(page, "Play against the AI");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(page.getByTestId("decision")).toBeVisible();

  const gameOver = page.getByText("Game over");
  for (let step = 0; step < 300; step++) {
    await yourDecision(page).or(gameOver).first().waitFor();
    if (await gameOver.isVisible()) break;
    await answerOnce(page);
  }
  const line = page.getByTestId("status-bar").getByText(/^Game over: /);
  await expect(line).toBeVisible();
  return line.innerText();
}
