// The gift code area in the game over panel's Full Game offer on a phone held sideways (844x390): opening "Restore or
// redeem a gift code" must not push the panel's top or the answer off the screen (follow-up from #929). It runs on the
// buyer's test page (e2e/buyer/), where the Platform sells the game.
import { expect, test } from "@playwright/test";
import { answerOnce, decisionOrGameOver, walkToGameOverPanel } from "./answer.ts";
import { fixRandom } from "./start.ts";

test("opening the gift code area keeps the panel's top and the answer in view at 844x390", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 844, height: 390 });
  await fixRandom(page, 668);
  await page.goto("/e2e/buyer/index.html");
  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  const gameOver = page.getByTestId("status-bar").getByText(/^Game over: /);
  for (let step = 0; step < 100 && !(await gameOver.isVisible()); step++) {
    await decisionOrGameOver(page);
    if (await gameOver.isVisible()) break;
    await answerOnce(page);
  }
  await expect(gameOver).toBeVisible();
  await walkToGameOverPanel(page);

  const panel = page.getByRole("dialog", { name: "Game over" });
  const offer = panel.getByRole("region", { name: "The Full Game" });
  await offer.getByText("Restore or redeem a gift code", { exact: true }).click();
  await offer.getByRole("button", { name: "Restore purchase" }).click();
  const answer = offer.getByRole("status").or(offer.getByRole("alert")).first();
  await expect(answer).toBeVisible();

  // Taller than the screen allows: a person can scroll it (hidden overflow would cut off what lies past the edge, and
  // only a script could reach it).
  const room = await panel.evaluate((el) => ({
    taller: el.scrollHeight > el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
  }));
  if (room.taller) expect(["auto", "scroll"]).toContain(room.overflowY);
  const viewport = page.viewportSize()!;
  const panelBox = (await panel.boundingBox())!;
  expect(panelBox.y, "the panel's top is on screen").toBeGreaterThanOrEqual(0);
  expect(panelBox.y + panelBox.height, "the panel's bottom is on screen").toBeLessThanOrEqual(viewport.height);
  // Seen, not clipped away by the panel's edge: the answer was brought into view.
  await expect(answer).toBeInViewport({ ratio: 1 });
  await panel.evaluate((el) => el.scrollTo(0, 0));
  await expect(panel.getByRole("heading", { name: "Game over" })).toBeInViewport({ ratio: 1 });
});
