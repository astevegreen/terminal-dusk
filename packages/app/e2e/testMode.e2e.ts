import { expect, test } from "@playwright/test";
import { liftedCard, stripChips } from "./answer.ts";
import { viewAs } from "./menu.ts";
import { playOpening } from "./start.ts";

test("test mode: LIO and SAE pick a lead card and the reveal shows in the log", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Test mode" }).click();
  await expect(page.getByRole("heading", { name: "Test mode" })).toBeVisible();

  // LIO picks its first card from the hand strip (L6, #486): tap the card to lift it, then its "Choose this card" (#775).
  await stripChips(page)
    .filter({ hasText: /^\d*Test card 1$/ })
    .click();
  await liftedCard(page).getByRole("button", { name: "Choose this card", exact: true }).click();
  // Then SAE picks.
  await viewAs(page, "SAE");
  await expect(page.getByTestId("hand")).toContainText("Test card 9");
  await stripChips(page)
    .filter({ hasText: /^\d*Test card 9$/ })
    .click();
  await liftedCard(page).getByRole("button", { name: "Choose this card", exact: true }).click();

  // Both cards are now revealed, so their events show in SAE's log.
  await expect(page.getByTestId("log")).toContainText("Marker Test card 1 event");
  await expect(page.getByTestId("log")).toContainText("Marker Test card 9 event");
  await expect(page.getByTestId("refusal")).toHaveText("No refusal");
});

// The owner's steps to the test game (#1106): Test mode, its button, a side, and the game deals 6 cards.
test('test mode: "Test: hands of 6, 3 plays" starts the real game against the AI with 6 cards each', async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Test mode" }).click();
  await page.getByRole("button", { name: "Test: hands of 6, 3 plays" }).click();
  await expect(page.getByText("Test: hands of 6, 3 plays a turn.")).toBeVisible();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  // The opening influence goes first; the hand is dealt when the first turn starts.
  await playOpening(page);
  await expect(stripChips(page)).toHaveCount(6, { timeout: 30_000 });
});
