// The opening-picks and game-over panels over the map (#779), in a browser at each project's size (844x390 first):
// each fits on the screen with no scroll, every button is at least 44 px tall, the keyboard reaches the buttons in
// order, and See the replay, New game and Home each open their screen. The free game against the Easy AI is played
// out from the home screen; the unit tests (src/game/endPanels.dom.test.tsx) hold the content.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { answerOnce, gameOverLine, questionOf, walkToGameOverPanel, yourDecision } from "./answer.ts";
import { menuBody, openMenu } from "./menu.ts";
import { fixRandom } from "./start.ts";

async function startFreeGame(page: Page): Promise<void> {
  await fixRandom(page, 779);
  await page.goto("/");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
}

/** Answers every decision, closing each opening picks panel with Escape, until the game is over. */
async function playToTheEnd(page: Page): Promise<void> {
  const over = gameOverLine(page);
  const picks = page.getByRole("dialog", { name: "Opening picks" });
  for (let step = 0; step < 300 && !(await over.isVisible()); step++) {
    await yourDecision(page).or(over).first().waitFor();
    if (await over.isVisible()) break;
    if (await picks.isVisible()) await page.keyboard.press("Escape");
    await answerOnce(page);
  }
  await walkToGameOverPanel(page);
}

/** The panel is whole on the screen, nothing in it scrolls, and each button is a full 44 px tap. */
async function expectFits(page: Page, panel: Locator): Promise<void> {
  const size = page.viewportSize()!;
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width);
  expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  expect(
    await panel.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  for (const button of await panel.getByRole("button").all()) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
}

test("the opening picks panel appears once both picks are revealed, fits, and closes with Escape", async ({
  page,
}, info) => {
  await startFreeGame(page);
  const panel = page.getByRole("dialog", { name: "Opening picks" });
  await expect(panel).toHaveCount(0);
  for (let step = 0; step < 60 && !(await panel.isVisible()); step++) {
    await yourDecision(page).or(panel).first().waitFor();
    if (await panel.isVisible()) break;
    await answerOnce(page);
  }
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("card resolves first.");
  await expectFits(page, panel);
  await page.screenshot({ path: info.outputPath("opening-picks.png") });
  await panel.getByRole("button").first().click();
  await expect(panel.getByRole("button", { name: "Back to the picks" })).toBeVisible();
  await expectFits(page, panel);
  await panel.getByRole("button", { name: "Back to the picks" }).click();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("the game over panel fits, and See the replay, New game and Home open their screens", async ({ page }, info) => {
  test.setTimeout(180_000);
  await startFreeGame(page);
  await playToTheEnd(page);
  const panel = page.getByRole("dialog", { name: "Game over" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Game over" })).toBeVisible();
  await expectFits(page, panel);
  await page.screenshot({ path: info.outputPath("game-over.png") });

  // Keyboard order: See the replay, New game, Home.
  const names = await panel.getByRole("button").evaluateAll((all) => all.map((b) => b.textContent));
  expect(names.filter((n) => n !== "Get the Full Game" && n !== "Restore purchase")).toEqual([
    "See the replay",
    "New game",
    "Home",
  ]);

  await panel.getByRole("button", { name: "See the replay" }).click();
  await expect(panel).toHaveCount(0);
  await openMenu(page);
  await menuBody(page).getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeVisible();

  await panel.getByRole("button", { name: "New game" }).click();
  await expect(page.getByRole("button", { name: "Play as LIO" })).toBeVisible();
  await page.goBack().catch(() => undefined);
});

test("Home on the game over panel returns to the home menu", async ({ page }) => {
  test.setTimeout(180_000);
  await startFreeGame(page);
  await playToTheEnd(page);
  await page.getByRole("dialog", { name: "Game over" }).getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" })).toBeVisible();
});
