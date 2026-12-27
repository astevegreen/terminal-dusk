// The short game against the AI, The Thaw (#668): a guest plays its 3 turns from the home screen with the network off and
// sees the result, with no Full Game offer (owner, 27 Dec 2026), and no request leaves the page. It runs on the built app, as
// players get it (builtApp.ts), at phone (844x390) and desktop sizes.
import { expect, test } from "@playwright/test";
import { answerOnce, decisionOrGameOver, questionOf, walkToGameOverPanel } from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { offerOn } from "./fullGameOffer.ts";
import { fixRandom, instantMoves } from "./start.ts";

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});
test.beforeEach(({ page }) => instantMoves(page));

test("the short game against the AI ends with the result and no Full Game offer, offline (#668)", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await fixRandom(page, 668);
  await page.goto(app.url);
  await expect(page.getByRole("button", { name: "Play a short game: The Thaw (Era 1)" })).toBeVisible();
  await context.setOffline(true);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play a short game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  // The short game is played on the six-region map (#767).
  await expect(page.getByTestId("map-area").locator(".dm-marker")).toHaveCount(42);

  const gameOver = page.getByTestId("status-bar").getByText(/^Game over: /);
  for (let step = 0; step < 300 && !(await gameOver.isVisible()); step++) {
    await decisionOrGameOver(page);
    if (await gameOver.isVisible()) break;
    await answerOnce(page);
  }
  await expect(gameOver).toBeVisible();
  await walkToGameOverPanel(page);

  const panel = page.getByRole("dialog", { name: "Game over" });
  await expect(panel.getByRole("button", { name: "New game" })).toBeInViewport({ ratio: 1 });
  await expect(offerOn(page)).toHaveCount(0);
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);

  expect(requests.filter((url) => !url.startsWith("blob:") && !url.startsWith("data:"))).toEqual([]);
});
