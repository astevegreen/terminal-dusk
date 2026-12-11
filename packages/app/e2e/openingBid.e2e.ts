// The opening bid's reveal stays readable (#1086), at both configured sizes: at the Normal move speed the line
// "Opening bid: LIO 5, SAE 1. ..." is still on the screen 2 seconds after the bid (the placing prompt's order line is
// in src/placingOrder.test.tsx).
import { expect, test } from "@playwright/test";
import { decisionButtons, questionOf } from "./answer.ts";
import { openOwnerGame } from "./start.ts";

test("the opening bid's result is still on screen 2 s after the bid", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("move.speed", "normal"));
  await openOwnerGame(page, "Play against the AI");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toContainText("bid a Contingency card in secret");
  await decisionButtons(page).first().click();
  const bidAt = Date.now();
  await expect.poll(() => Date.now() - bidAt, { timeout: 5000 }).toBeGreaterThanOrEqual(2000);
  await expect(page.getByTestId("beat-line")).toContainText(/Opening bid: LIO \d+, SAE \d+\./);
});
