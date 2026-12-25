// The log drawer reads top to bottom with the newest line last, and opens at the bottom (#877). The owner, 3 Dec 2026:
// "Log should go from top to bottom, not bottom to top." Run at both configured sizes in the six-region game.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { answerOnce, closeOpeningPanel, decisionOrGameOver, gameOverLine } from "./answer.ts";
import { logButton } from "./menu.ts";
import { startSixRegionGame } from "./start.ts";

const items = (page: Page) => page.getByTestId("log").locator("li");
const atBottom = (page: Page): Promise<boolean> =>
  page
    .getByTestId("log")
    .evaluate((box) => box.scrollHeight > box.clientHeight && box.scrollHeight - box.scrollTop - box.clientHeight <= 2);

/**
 * Plays on until the log is longer than the drawer is tall and the rival has finished moving. A new decision closes the
 * log drawer (drawerControl.ts), so a log opened while one is still on its way can close before it is read.
 */
async function playUntilLogScrolls(page: Page): Promise<void> {
  const over = gameOverLine(page);
  for (let step = 0; step < 150; step++) {
    await decisionOrGameOver(page);
    if ((await items(page).count()) >= 40 || (await over.isVisible())) break;
    await answerOnce(page);
  }
  // The lead cards panel, when it shows, lies over the hand and its Log button.
  await closeOpeningPanel(page);
}

test.setTimeout(120_000);

test("the log opens at its bottom, and again at its bottom after a reader scrolled up and closed it", async ({
  page,
}) => {
  await startSixRegionGame(page);
  await playUntilLogScrolls(page);
  await logButton(page).click();
  await expect(page.getByTestId("log")).toBeVisible();
  await expect.poll(() => atBottom(page)).toBe(true);
  // The first line is the oldest and the last the newest, so they differ.
  const first = await items(page).first().innerText();
  const last = await items(page).last().innerText();
  expect(first).not.toBe(last);
  await page.getByTestId("log").evaluate((box) => (box.scrollTop = 0));
  await expect.poll(() => atBottom(page)).toBe(false);
  await page.getByRole("dialog", { name: "Game log" }).getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByTestId("log")).toBeHidden();
  await logButton(page).click();
  await expect.poll(() => atBottom(page)).toBe(true);
});
