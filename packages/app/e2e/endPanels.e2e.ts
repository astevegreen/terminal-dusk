// The opening-picks and game-over panels over the map (#779), in a browser at each project's size (844x390 first):
// each fits on the screen with no scroll, every button is at least 44 px tall, the keyboard reaches the buttons in
// order, and See the replay, New game and Home each open their screen. The free game against the Easy AI is played
// out from the home screen; the unit tests (src/game/endPanels.dom.test.tsx) hold the content.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  answerOnce,
  decisionOrGameOver,
  gameOverLine,
  questionOf,
  walkToGameOverPanel,
  yourDecision,
} from "./answer.ts";
import { expectFits } from "./measure.ts";
import { menuBody, openMenu } from "./menu.ts";
import { wheelToDeepest } from "./deepZoom.ts";
import { mapForm } from "./mapTaps.ts";
import { fixRandom } from "./start.ts";

async function startFreeGame(page: Page): Promise<void> {
  await fixRandom(page, 779);
  await page.goto("/");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
}

/** Answers every decision, closing each lead cards panel with Escape, until the game is over. */
async function playToTheEnd(page: Page): Promise<void> {
  const over = gameOverLine(page);
  const picks = page.getByRole("dialog", { name: "Lead cards" });
  for (let step = 0; step < 300 && !(await over.isVisible()); step++) {
    await decisionOrGameOver(page);
    if (await over.isVisible()) break;
    if (await picks.isVisible()) await page.keyboard.press("Escape");
    await answerOnce(page);
  }
  await walkToGameOverPanel(page);
}

test("the lead cards panel appears once both picks are revealed, fits, and closes with Escape", async ({
  page,
}, info) => {
  await startFreeGame(page);
  const panel = page.getByRole("dialog", { name: "Lead cards" });
  await expect(panel).toHaveCount(0);
  for (let step = 0; step < 60 && !(await panel.isVisible()); step++) {
    await yourDecision(page).or(panel).first().waitFor();
    if (await panel.isVisible()) break;
    await answerOnce(page);
  }
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("card resolves first.");
  await expectFits(page, panel);
  // Never both at once (#1091): the card being resolved shows only after the picks are closed.
  await expect(page.getByTestId("played-card")).toBeHidden();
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

test("the region header does not cover the game over panel's top when the map is zoomed in", async ({ page }) => {
  test.setTimeout(180_000);
  await startFreeGame(page);
  await playToTheEnd(page);
  const panel = page.getByRole("dialog", { name: "Game over" });
  await expect(panel).toBeVisible();
  const header = page.getByRole("navigation", { name: "Region shown" });
  // A wheel zooms in at the map's lower right, clear of the panel: a phone's row of lasting chips (#1038) shortens the map, and a tap on Europe's open
  // ground can find every spot of it under a country.
  const area = page.getByTestId("map-area");
  const view = (await area.locator(".dm-view").boundingBox())!;
  await wheelToDeepest(page, area, { x: view.x + view.width * 0.8, y: view.y + view.height * 0.9 });
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  // Hidden while the panel shows (its room is kept), so it cannot lie over the panel's top at 844x390.
  await expect(header).toBeHidden();
  await expect(panel.getByRole("heading", { name: "Game over" })).toBeInViewport({ ratio: 1 });
});
