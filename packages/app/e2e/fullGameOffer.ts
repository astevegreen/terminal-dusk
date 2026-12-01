// What a free game shows at its end (#647, #668), checked the same way in each test that plays one out.
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { menuBody, menuButton, openMenu } from "./menu.ts";

/** The offer: its placeholder label and words, and a buy button that cannot be tapped yet, 44 px tall, on screen,
 *  with New game in the strip's menu (#770); the AI had no answer refused. */
export async function expectFullGameOffer(page: Page, inPanel = true): Promise<void> {
  // A game against the AI has the offer in its game over panel (#779); the tutorial keeps it under the game.
  const where = inPanel ? page.getByRole("dialog", { name: "Game over" }) : page;
  const offer = where.getByRole("region", { name: "The Full Game" });
  await expect(offer.getByText("Placeholder offer", { exact: true })).toBeVisible();
  await expect(offer.getByText(/^Placeholder: the free game ends after Era 1/)).toBeVisible();
  const buy = offer.getByRole("button", { name: "Get the Full Game" });
  await expect(buy).toBeDisabled();
  const box = await buy.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await openMenu(page);
  await expect(menuBody(page).getByRole("button", { name: "New game" })).toBeVisible();
  await menuButton(page).click();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
}
